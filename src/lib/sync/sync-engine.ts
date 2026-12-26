import type {
  ConflictInfo,
  NotoDocument,
  NotoFolder,
} from "@/lib/types";
import { extractPlainText } from "@/lib/utils";
import type { JSONContent } from "@tiptap/core";

export interface SyncFolderResult {
  driveFolderId: string;
}

export interface SyncDocResult {
  status: "saved" | "offline" | "error" | "conflict";
  document?: Partial<NotoDocument>;
  conflict?: ConflictInfo;
  error?: string;
}

export async function ensureWorkspaceDriveFolderId(
  workspace: NotoDocument["workspace"]
): Promise<string> {
  const res = await fetch("/api/drive/folders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      workspace,
      workspaceRootOnly: true,
    }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error ?? `Failed to resolve ${workspace} Drive folder.`);
  }
  const data = (await res.json()) as { id: string };
  return data.id;
}

export async function ensureDriveFolderChain(
  folderId: string | null,
  workspace: NotoDocument["workspace"],
  foldersById: Map<string, NotoFolder>,
  onFolderSynced: (folderId: string, driveFolderId: string) => Promise<void>
): Promise<string | null> {
  if (!folderId) return null;
  const folder = foldersById.get(folderId);
  if (!folder) return null;
  if (folder.driveFolderId) return folder.driveFolderId;

  const parentDriveId = folder.parentId
    ? await ensureDriveFolderChain(
        folder.parentId,
        workspace,
        foldersById,
        onFolderSynced
      )
    : null;

  const res = await fetch("/api/drive/folders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: folder.name,
      workspace,
      parentDriveFolderId: parentDriveId,
    }),
  });

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error ?? `Failed to ensure Drive folder "${folder.name}"`);
  }

  const data = (await res.json()) as { id: string };
  await onFolderSynced(folder.id, data.id);
  return data.id;
}

export async function syncDocumentToGoogle(params: {
  doc: NotoDocument;
  foldersById: Map<string, NotoFolder>;
  onFolderSynced: (folderId: string, driveFolderId: string) => Promise<void>;
  forceOverwrite?: boolean;
}): Promise<SyncDocResult> {
  const { doc, foldersById, onFolderSynced, forceOverwrite = false } = params;

  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return { status: "offline", error: "You appear to be offline. Saved locally." };
  }

  try {
    // 1. Create native Google Doc if not linked yet
    if (!doc.driveDocId) {
      const parentDriveFolderId = await ensureDriveFolderChain(
        doc.folderId,
        doc.workspace,
        foldersById,
        onFolderSynced
      );

      const res = await fetch("/api/docs/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: doc.title || "Untitled document",
          workspace: doc.workspace,
          parentFolderId: parentDriveFolderId,
          content: doc.content,
          idempotencyKey: doc.createIdempotencyKey ?? doc.id,
        }),
      });
      if (process.env.NODE_ENV === "development") {
        console.info("[noto-sync] POST /api/docs/create", { status: res.status });
      }

      if (res.status === 401) {
        return {
          status: "error",
          error: "Google session expired. Please reconnect in Settings.",
        };
      }

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        return {
          status: "error",
          error: data.error ?? "Failed to create Google Doc.",
        };
      }

      const data = (await res.json()) as {
        id: string;
        name: string;
        modifiedTime: string;
        webViewLink: string;
        revisionId: string | null;
      };

      return {
        status: "saved",
        document: {
          driveDocId: data.id,
          driveFolderId: parentDriveFolderId,
          driveWebViewLink: data.webViewLink,
          remoteModifiedTime: data.modifiedTime,
          remoteRevisionId: data.revisionId,
          lastSyncedAt: new Date().toISOString(),
          syncStatus: "saved",
          syncError: null,
          dirty: false,
        },
      };
    }

    // 2. Update existing native Google Doc with conflict check
    const res = await fetch(`/api/docs/${encodeURIComponent(doc.driveDocId)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: doc.title || "Untitled document",
        content: doc.content,
        baseModifiedTime: doc.remoteModifiedTime,
        baseRevisionId: doc.remoteRevisionId,
        forceOverwrite,
      }),
    });
    if (process.env.NODE_ENV === "development") {
      console.info("[noto-sync] PUT /api/docs/[id]", { status: res.status });
    }

    if (res.status === 409) {
      const data = (await res.json()) as {
        remoteTitle: string;
        remoteContent: JSONContent;
        remoteModifiedTime: string;
        remoteRevisionId: string | null;
      };
      return {
        status: "conflict",
        conflict: {
          documentId: doc.id,
          localUpdatedAt: doc.updatedAt,
          remoteModifiedTime: data.remoteModifiedTime,
          remoteTitle: data.remoteTitle,
          remoteContent: data.remoteContent,
          remotePlainText: extractPlainText(data.remoteContent),
          remoteRevisionId: data.remoteRevisionId,
        },
      };
    }

    if (res.status === 401) {
      return {
        status: "error",
        error: "Google session expired. Please reconnect in Settings.",
      };
    }

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      return {
        status: "error",
        error: data.error ?? "Failed to sync document to Google Docs.",
      };
    }

    const data = (await res.json()) as {
      modifiedTime: string;
      webViewLink: string;
      revisionId: string | null;
    };

    return {
      status: "saved",
      document: {
        driveWebViewLink: data.webViewLink,
        remoteModifiedTime: data.modifiedTime,
        remoteRevisionId: data.revisionId,
        lastSyncedAt: new Date().toISOString(),
        syncStatus: "saved",
        syncError: null,
        dirty: false,
      },
    };
  } catch (err) {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      return { status: "offline", error: "Connection lost. Saved locally." };
    }
    return {
      status: "error",
      error: err instanceof Error ? err.message : "Network error during sync.",
    };
  }
}

export async function performDriveFileAction(
  driveDocId: string,
  action: "rename" | "move" | "trash" | "restore",
  payload: { name?: string; addParentId?: string; removeParentId?: string } = {}
): Promise<boolean> {
  if (typeof navigator !== "undefined" && !navigator.onLine) return false;
  const res = await fetch(`/api/drive/files/${encodeURIComponent(driveDocId)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, ...payload }),
  });
  return res.ok;
}

export async function permanentlyDeleteDriveDoc(driveDocId: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && !navigator.onLine) return false;
  const res = await fetch(`/api/drive/files/${encodeURIComponent(driveDocId)}`, {
    method: "DELETE",
  });
  return res.ok;
}
