"use client";

import * as React from "react";
import type { JSONContent } from "@tiptap/core";
import {
  DEFAULT_SETTINGS,
  EMPTY_DOC_CONTENT,
  type AppSettings,
  type ConflictInfo,
  type GoogleUserSession,
  type NotoDocument,
  type NotoFolder,
  type WorkspaceType,
} from "@/lib/types";
import { notoDB } from "@/lib/db/indexed-db";
import {
  countWords,
  extractPlainText,
  generateId,
  normalizeTag,
} from "@/lib/utils";
import {
  ensureDriveFolderChain,
  ensureWorkspaceDriveFolderId,
  performDriveFileAction,
  permanentlyDeleteDriveDoc,
  syncDocumentToGoogle,
} from "@/lib/sync/sync-engine";
import { useTheme } from "@/components/layout/theme-provider";

interface WorkspaceContextValue {
  ready: boolean;
  documents: NotoDocument[];
  folders: NotoFolder[];
  settings: AppSettings;
  session: GoogleUserSession;
  online: boolean;
  activeConflict: ConflictInfo | null;
  dismissConflict: () => void;

  // Session & Drive
  refreshSession: () => Promise<void>;
  disconnectGoogle: () => Promise<void>;
  pullFromGoogleDrive: () => Promise<{ imported: number; updated: number; error?: string }>;

  // Documents CRUD
  createDocument: (opts?: {
    title?: string;
    workspace?: WorkspaceType;
    folderId?: string | null;
    content?: JSONContent;
    tags?: string[];
  }) => Promise<NotoDocument>;
  updateDocumentLocal: (
    id: string,
    patch: {
      title?: string;
      content?: JSONContent;
      tags?: string[];
    }
  ) => Promise<NotoDocument | undefined>;
  markDocumentOpened: (id: string) => Promise<void>;
  renameDocument: (id: string, title: string) => Promise<void>;
  duplicateDocument: (id: string) => Promise<NotoDocument | undefined>;
  moveDocument: (id: string, folderId: string | null, workspace?: WorkspaceType) => Promise<void>;
  toggleFavorite: (id: string) => Promise<void>;
  addTag: (id: string, tag: string) => Promise<void>;
  removeTag: (id: string, tag: string) => Promise<void>;
  trashDocument: (id: string) => Promise<void>;
  restoreDocument: (id: string) => Promise<void>;
  deleteDocumentPermanently: (id: string) => Promise<void>;
  syncDocumentNow: (id: string, forceOverwrite?: boolean) => Promise<void>;
  acceptRemoteConflict: (documentId: string) => Promise<void>;

  // Folders CRUD
  createFolder: (opts: {
    name: string;
    workspace: WorkspaceType;
    parentId?: string | null;
  }) => Promise<NotoFolder>;
  renameFolder: (id: string, name: string) => Promise<void>;
  deleteFolder: (id: string) => Promise<void>;

  // Settings
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>;
}

const WorkspaceContext = React.createContext<WorkspaceContextValue | null>(null);

const devLog = (event: string, meta?: Record<string, unknown>) => {
  if (process.env.NODE_ENV === "development") {
    console.info(`[noto-sync] ${event}`, meta ?? {});
  }
};

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const { setTheme } = useTheme();
  const [ready, setReady] = React.useState(false);
  const [documents, setDocuments] = React.useState<NotoDocument[]>([]);
  const [folders, setFolders] = React.useState<NotoFolder[]>([]);
  const [settings, setSettings] = React.useState<AppSettings>(DEFAULT_SETTINGS);
  const [session, setSession] = React.useState<GoogleUserSession>({
    authenticated: false,
    configured: false,
    user: null,
  });
  const [online, setOnline] = React.useState(true);
  const [activeConflict, setActiveConflict] = React.useState<ConflictInfo | null>(null);

  const documentsRef = React.useRef<NotoDocument[]>([]);
  const foldersRef = React.useRef<NotoFolder[]>([]);
  const sessionRef = React.useRef<GoogleUserSession>(session);

  React.useEffect(() => {
    documentsRef.current = documents;
  }, [documents]);
  React.useEffect(() => {
    foldersRef.current = folders;
  }, [folders]);
  React.useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  const refreshSession = React.useCallback(async () => {
    try {
      const res = await fetch("/api/auth/session", {
        cache: "no-store",
        credentials: "same-origin",
      });
      if (res.ok) {
        const data = (await res.json()) as GoogleUserSession;
        sessionRef.current = data;
        setSession(data);
        devLog("session_refreshed", {
          authenticated: data.authenticated,
          configured: data.configured,
        });
      }
    } catch {
      devLog("session_refresh_failed", { reason: "network_error" });
    }
  }, []);

  React.useEffect(() => {
    setOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  React.useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [loadedDocs, loadedFolders, loadedSettings] = await Promise.all([
          notoDB.getAllDocuments(),
          notoDB.getAllFolders(),
          notoDB.getSettings(),
        ]);
        if (!active) return;
        setDocuments(loadedDocs);
        setFolders(loadedFolders);
        setSettings(loadedSettings);
        setTheme(loadedSettings.theme);
      } finally {
        if (active) setReady(true);
      }
      await refreshSession();
    })();
    return () => {
      active = false;
    };
  }, [refreshSession, setTheme]);

  const persistDocument = React.useCallback(async (doc: NotoDocument) => {
    await notoDB.putDocument(doc);
    const existingIdx = documentsRef.current.findIndex((d) => d.id === doc.id);
    const merged =
      existingIdx === -1
        ? [doc, ...documentsRef.current]
        : documentsRef.current.map((d) => (d.id === doc.id ? doc : d));
    const sorted = merged.sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
    documentsRef.current = sorted;
    setDocuments(sorted);
  }, []);

  const persistFolder = React.useCallback(async (folder: NotoFolder) => {
    await notoDB.putFolder(folder);
    const existingIdx = foldersRef.current.findIndex((f) => f.id === folder.id);
    const merged =
      existingIdx === -1
        ? [...foldersRef.current, folder]
        : foldersRef.current.map((f) => (f.id === folder.id ? folder : f));
    const sorted = merged.sort((a, b) => a.name.localeCompare(b.name));
    foldersRef.current = sorted;
    setFolders(sorted);
  }, []);

  const syncDocumentNow = React.useCallback(
    async (id: string, forceOverwrite = false) => {
      const doc = documentsRef.current.find((d) => d.id === id);
      if (!doc) {
        devLog("sync_skipped", { id, reason: "document_not_found" });
        return;
      }
      if (doc.deletedAt) {
        devLog("sync_skipped", { id, reason: "document_trashed" });
        return;
      }

      if (!sessionRef.current.authenticated) {
        devLog("sync_skipped", { id, reason: "not_authenticated" });
        return;
      }

      if (typeof navigator !== "undefined" && !navigator.onLine) {
        devLog("sync_skipped", { id, reason: "offline" });
        await persistDocument({
          ...doc,
          syncStatus: "offline",
          syncError: "You are offline. Changes are saved locally.",
        });
        await notoDB.putSyncQueueItem({
          id: `doc-${doc.id}`,
          entityType: "document",
          entityId: doc.id,
          action: doc.driveDocId ? "update" : "create",
          attempts: 0,
          nextRetryAt: Date.now() + 5000,
          lastError: "Offline",
          createdAt: new Date().toISOString(),
        });
        return;
      }

      devLog("sync_started", {
        id,
        action: doc.driveDocId ? "update" : "create",
        endpoint: doc.driveDocId
          ? `/api/docs/${doc.driveDocId}`
          : "/api/docs/create",
        forceOverwrite,
      });

      await persistDocument({ ...doc, syncStatus: "saving", syncError: null });

      const foldersById = new Map(foldersRef.current.map((f) => [f.id, f]));
      const result = await syncDocumentToGoogle({
        doc,
        foldersById,
        forceOverwrite,
        onFolderSynced: async (folderId, driveFolderId) => {
          const target = foldersRef.current.find((f) => f.id === folderId);
          if (target) {
            await persistFolder({
              ...target,
              driveFolderId,
              updatedAt: new Date().toISOString(),
            });
          }
        },
      });

      devLog("sync_finished", {
        id,
        status: result.status,
        hasError: Boolean(result.error),
      });

      const latest = documentsRef.current.find((d) => d.id === id) ?? doc;

      if (result.status === "saved" && result.document) {
        await persistDocument({ ...latest, ...result.document });
        await notoDB.removeSyncQueueByEntity(id);
        setActiveConflict((prev) => (prev?.documentId === id ? null : prev));
      } else if (result.status === "conflict" && result.conflict) {
        await persistDocument({
          ...latest,
          syncStatus: "conflict",
          syncError: "Newer changes exist in Google Docs.",
        });
        setActiveConflict(result.conflict);
      } else if (result.status === "offline") {
        await persistDocument({
          ...latest,
          syncStatus: "offline",
          syncError: result.error ?? "Offline — saved locally.",
        });
      } else {
        await persistDocument({
          ...latest,
          syncStatus: "error",
          syncError: result.error ?? "Sync failed.",
        });
      }
    },
    [persistDocument, persistFolder]
  );

  // Replay pending offline sync items automatically when coming back online
  React.useEffect(() => {
    if (!online || !ready || !session.authenticated) return;
    let cancelled = false;
    (async () => {
      const queue = await notoDB.getSyncQueue();
      for (const item of queue) {
        if (cancelled) break;
        if (item.entityType === "document") {
          await syncDocumentNow(item.entityId);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [online, ready, session.authenticated, syncDocumentNow]);

  const createDocument = React.useCallback(
    async (opts?: {
      title?: string;
      workspace?: WorkspaceType;
      folderId?: string | null;
      content?: JSONContent;
      tags?: string[];
    }) => {
      const now = new Date().toISOString();
      const content = opts?.content ?? EMPTY_DOC_CONTENT;
      const plainText = extractPlainText(content);
      const id = generateId();
      const doc: NotoDocument = {
        id,
        title: opts?.title?.trim() || "Untitled document",
        content,
        plainText,
        workspace: opts?.workspace ?? settings.defaultWorkspace,
        folderId: opts?.folderId ?? null,
        tags: (opts?.tags ?? []).map(normalizeTag).filter(Boolean),
        isFavorite: false,
        wordCount: countWords(plainText),
        createdAt: now,
        updatedAt: now,
        lastOpenedAt: now,
        deletedAt: null,
        driveDocId: null,
        driveFolderId: null,
        driveWebViewLink: null,
        remoteModifiedTime: null,
        remoteRevisionId: null,
        lastSyncedAt: null,
        syncStatus: sessionRef.current.authenticated ? "saving" : "local",
        syncError: null,
        dirty: true,
        createIdempotencyKey: generateId(),
      };
      await persistDocument(doc);
      if (sessionRef.current.authenticated && settings.autoSyncEnabled) {
        void syncDocumentNow(doc.id);
      } else {
        devLog("create_sync_skipped", {
          id: doc.id,
          authenticated: sessionRef.current.authenticated,
          autoSyncEnabled: settings.autoSyncEnabled,
        });
      }
      return doc;
    },
    [persistDocument, settings.autoSyncEnabled, settings.defaultWorkspace, syncDocumentNow]
  );

  const updateDocumentLocal = React.useCallback(
    async (
      id: string,
      patch: { title?: string; content?: JSONContent; tags?: string[] }
    ) => {
      const current = documentsRef.current.find((d) => d.id === id);
      if (!current) return undefined;
      const nextContent = patch.content ?? current.content;
      const nextPlain =
        patch.content !== undefined ? extractPlainText(nextContent) : current.plainText;
      const nextDoc: NotoDocument = {
        ...current,
        title: patch.title !== undefined ? patch.title : current.title,
        content: nextContent,
        plainText: nextPlain,
        tags: patch.tags ?? current.tags,
        wordCount: countWords(nextPlain),
        updatedAt: new Date().toISOString(),
        dirty: true,
        syncStatus: sessionRef.current.authenticated
          ? online
            ? current.syncStatus === "conflict"
              ? "conflict"
              : "saving"
            : "offline"
          : "local",
      };
      await persistDocument(nextDoc);
      return nextDoc;
    },
    [online, persistDocument]
  );

  const markDocumentOpened = React.useCallback(
    async (id: string) => {
      const current = documentsRef.current.find((d) => d.id === id);
      if (!current) return;
      const updated = { ...current, lastOpenedAt: new Date().toISOString() };
      await notoDB.putDocument(updated);
      setDocuments((prev) => prev.map((d) => (d.id === id ? updated : d)));
    },
    []
  );

  const renameDocument = React.useCallback(
    async (id: string, title: string) => {
      const trimmed = title.trim();
      if (!trimmed) return;
      const current = documentsRef.current.find((d) => d.id === id);
      if (!current) return;
      const isSynced = Boolean(current.driveDocId && sessionRef.current.authenticated);
      const updated: NotoDocument = {
        ...current,
        title: trimmed,
        updatedAt: new Date().toISOString(),
        dirty: true,
        syncStatus: isSynced ? (online ? "saving" : "offline") : "local",
      };
      await persistDocument(updated);
      if (isSynced && online) {
        const ok = await performDriveFileAction(current.driveDocId!, "rename", {
          name: trimmed,
        });
        await persistDocument({
          ...updated,
          dirty: !ok,
          syncStatus: ok ? "saved" : "error",
          syncError: ok ? null : "Failed to rename document in Google Drive.",
        });
      }
    },
    [online, persistDocument]
  );

  const duplicateDocument = React.useCallback(
    async (id: string) => {
      const current = documentsRef.current.find((d) => d.id === id);
      if (!current) return undefined;
      return createDocument({
        title: `${current.title} (Copy)`,
        workspace: current.workspace,
        folderId: current.folderId,
        content: structuredClone(current.content),
        tags: [...current.tags],
      });
    },
    [createDocument]
  );

  const moveDocument = React.useCallback(
    async (id: string, folderId: string | null, workspace?: WorkspaceType) => {
      const current = documentsRef.current.find((d) => d.id === id);
      if (!current) return;
      const nextWorkspace =
        workspace ??
        (folderId
          ? foldersRef.current.find((f) => f.id === folderId)?.workspace ??
            current.workspace
          : current.workspace);

      let nextDriveFolderId = current.driveFolderId;
      let moveSyncStatus = current.syncStatus;
      let moveSyncError: string | null = current.syncError;

      if (current.driveDocId && sessionRef.current.authenticated && online) {
        try {
          const foldersById = new Map(foldersRef.current.map((f) => [f.id, f]));
          const targetDriveId = folderId
            ? await ensureDriveFolderChain(
                folderId,
                nextWorkspace,
                foldersById,
                async (fid, did) => {
                  const target = foldersRef.current.find((f) => f.id === fid);
                  if (target) {
                    await persistFolder({ ...target, driveFolderId: did });
                  }
                }
              )
            : await ensureWorkspaceDriveFolderId(nextWorkspace);

          if (targetDriveId) {
            const ok = await performDriveFileAction(current.driveDocId, "move", {
              addParentId: targetDriveId,
              removeParentId: current.driveFolderId ?? undefined,
            });
            if (ok) {
              nextDriveFolderId = targetDriveId;
              moveSyncStatus = "saved";
              moveSyncError = null;
            } else {
              moveSyncStatus = "error";
              moveSyncError = "Failed to move file in Google Drive. Retry sync.";
            }
          }
        } catch (err) {
          moveSyncStatus = "error";
          moveSyncError =
            err instanceof Error
              ? err.message
              : "Failed to move file in Google Drive.";
        }
      } else if (current.driveDocId && sessionRef.current.authenticated && !online) {
        moveSyncStatus = "offline";
        moveSyncError = "Moved locally. Will sync to Drive when back online.";
      }

      await persistDocument({
        ...current,
        folderId,
        workspace: nextWorkspace,
        driveFolderId: nextDriveFolderId,
        syncStatus: moveSyncStatus,
        syncError: moveSyncError,
        updatedAt: new Date().toISOString(),
      });
    },
    [online, persistDocument, persistFolder]
  );

  const toggleFavorite = React.useCallback(
    async (id: string) => {
      const current = documentsRef.current.find((d) => d.id === id);
      if (!current) return;
      await persistDocument({
        ...current,
        isFavorite: !current.isFavorite,
        updatedAt: new Date().toISOString(),
      });
    },
    [persistDocument]
  );

  const addTag = React.useCallback(
    async (id: string, rawTag: string) => {
      const tag = normalizeTag(rawTag);
      if (!tag) return;
      const current = documentsRef.current.find((d) => d.id === id);
      if (!current || current.tags.includes(tag)) return;
      await persistDocument({
        ...current,
        tags: [...current.tags, tag],
        updatedAt: new Date().toISOString(),
      });
    },
    [persistDocument]
  );

  const removeTag = React.useCallback(
    async (id: string, tag: string) => {
      const current = documentsRef.current.find((d) => d.id === id);
      if (!current) return;
      await persistDocument({
        ...current,
        tags: current.tags.filter((t) => t !== tag),
        updatedAt: new Date().toISOString(),
      });
    },
    [persistDocument]
  );

  const trashDocument = React.useCallback(
    async (id: string) => {
      const current = documentsRef.current.find((d) => d.id === id);
      if (!current) return;
      await persistDocument({
        ...current,
        deletedAt: new Date().toISOString(),
        isFavorite: false,
      });
      if (current.driveDocId && sessionRef.current.authenticated && online) {
        await performDriveFileAction(current.driveDocId, "trash");
      }
    },
    [online, persistDocument]
  );

  const restoreDocument = React.useCallback(
    async (id: string) => {
      const current = documentsRef.current.find((d) => d.id === id);
      if (!current) return;
      await persistDocument({
        ...current,
        deletedAt: null,
        updatedAt: new Date().toISOString(),
      });
      if (current.driveDocId && sessionRef.current.authenticated && online) {
        await performDriveFileAction(current.driveDocId, "restore");
      }
    },
    [online, persistDocument]
  );

  const deleteDocumentPermanently = React.useCallback(
    async (id: string) => {
      const current = documentsRef.current.find((d) => d.id === id);
      if (current?.driveDocId && sessionRef.current.authenticated && online) {
        await permanentlyDeleteDriveDoc(current.driveDocId);
      }
      await notoDB.deleteDocument(id);
      await notoDB.removeSyncQueueByEntity(id);
      setDocuments((prev) => prev.filter((d) => d.id !== id));
    },
    [online]
  );

  const acceptRemoteConflict = React.useCallback(
    async (documentId: string) => {
      if (!activeConflict || activeConflict.documentId !== documentId) return;
      const current = documentsRef.current.find((d) => d.id === documentId);
      if (!current) return;
      await persistDocument({
        ...current,
        title: activeConflict.remoteTitle,
        content: activeConflict.remoteContent,
        plainText: activeConflict.remotePlainText,
        wordCount: countWords(activeConflict.remotePlainText),
        remoteModifiedTime: activeConflict.remoteModifiedTime,
        remoteRevisionId: activeConflict.remoteRevisionId,
        updatedAt: activeConflict.remoteModifiedTime,
        lastSyncedAt: new Date().toISOString(),
        syncStatus: "saved",
        syncError: null,
        dirty: false,
      });
      setActiveConflict(null);
    },
    [activeConflict, persistDocument]
  );

  const createFolder = React.useCallback(
    async (opts: {
      name: string;
      workspace: WorkspaceType;
      parentId?: string | null;
    }) => {
      const now = new Date().toISOString();
      const folder: NotoFolder = {
        id: generateId(),
        name: opts.name.trim(),
        workspace: opts.workspace,
        parentId: opts.parentId ?? null,
        driveFolderId: null,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      };
      await persistFolder(folder);
      return folder;
    },
    [persistFolder]
  );

  const renameFolder = React.useCallback(
    async (id: string, name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      const current = foldersRef.current.find((f) => f.id === id);
      if (!current) return;
      await persistFolder({
        ...current,
        name: trimmed,
        updatedAt: new Date().toISOString(),
      });
      if (current.driveFolderId && sessionRef.current.authenticated && online) {
        await performDriveFileAction(current.driveFolderId, "rename", { name: trimmed });
      }
    },
    [online, persistFolder]
  );

  const deleteFolder = React.useCallback(async (id: string) => {
    // Recursively collect child folder IDs
    const toDelete = new Set<string>([id]);
    let added = true;
    while (added) {
      added = false;
      for (const f of foldersRef.current) {
        if (f.parentId && toDelete.has(f.parentId) && !toDelete.has(f.id)) {
          toDelete.add(f.id);
          added = true;
        }
      }
    }

    const rootFolder = foldersRef.current.find((f) => f.id === id);
    let workspaceDriveFolderId: string | null = null;
    if (rootFolder && sessionRef.current.authenticated && online) {
      try {
        workspaceDriveFolderId = await ensureWorkspaceDriveFolderId(
          rootFolder.workspace
        );
      } catch {
        // Non-fatal: documents will still be moved back to workspace root locally
      }
    }

    // Move documents in deleted folders back to workspace root (and Drive root if synced)
    for (const doc of documentsRef.current) {
      if (doc.folderId && toDelete.has(doc.folderId)) {
        let nextDriveFolderId = doc.driveFolderId;
        if (
          doc.driveDocId &&
          workspaceDriveFolderId &&
          sessionRef.current.authenticated &&
          online
        ) {
          const moved = await performDriveFileAction(doc.driveDocId, "move", {
            addParentId: workspaceDriveFolderId,
            removeParentId: doc.driveFolderId ?? undefined,
          });
          if (moved) {
            nextDriveFolderId = workspaceDriveFolderId;
          }
        }
        await persistDocument({
          ...doc,
          folderId: null,
          driveFolderId: nextDriveFolderId,
        });
      }
    }

    for (const fid of toDelete) {
      const folder = foldersRef.current.find((f) => f.id === fid);
      if (folder?.driveFolderId && sessionRef.current.authenticated && online) {
        await performDriveFileAction(folder.driveFolderId, "trash");
      }
      await notoDB.deleteFolder(fid);
    }
    setFolders((prev) => prev.filter((f) => !toDelete.has(f.id)));
  }, [online, persistDocument]);

  const disconnectGoogle = React.useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setSession((prev) => ({
      ...prev,
      authenticated: false,
      user: null,
      rootFolderId: null,
    }));
  }, []);

  const pullFromGoogleDrive = React.useCallback(async () => {
    if (!sessionRef.current.authenticated) {
      return { imported: 0, updated: 0, error: "Not connected to Google Drive." };
    }
    try {
      const res = await fetch("/api/drive/files");
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        return { imported: 0, updated: 0, error: data.error ?? "Failed to fetch Drive files." };
      }
      const data = (await res.json()) as {
        files: Array<{
          id: string;
          name: string;
          modifiedTime: string;
          trashed?: boolean;
          webViewLink?: string;
          appProperties?: Record<string, string>;
        }>;
      };

      let imported = 0;
      let updated = 0;

      for (const file of data.files) {
        const existing = documentsRef.current.find((d) => d.driveDocId === file.id);
        if (existing) {
          if (
            !existing.dirty &&
            file.modifiedTime &&
            (!existing.remoteModifiedTime ||
              new Date(file.modifiedTime) > new Date(existing.remoteModifiedTime))
          ) {
            const docRes = await fetch(`/api/docs/${encodeURIComponent(file.id)}`);
            if (docRes.ok) {
              const remote = await docRes.json();
              const plainText = extractPlainText(remote.content);
              await persistDocument({
                ...existing,
                title: remote.title,
                content: remote.content,
                plainText,
                wordCount: countWords(plainText),
                remoteModifiedTime: remote.modifiedTime,
                remoteRevisionId: remote.revisionId,
                driveWebViewLink: remote.webViewLink,
                deletedAt: remote.trashed ? existing.deletedAt ?? new Date().toISOString() : null,
                lastSyncedAt: new Date().toISOString(),
                syncStatus: "saved",
              });
              updated += 1;
            }
          }
          continue;
        }

        if (file.trashed) continue;
        const docRes = await fetch(`/api/docs/${encodeURIComponent(file.id)}`);
        if (!docRes.ok) continue;
        const remote = await docRes.json();
        const plainText = extractPlainText(remote.content);
        const now = new Date().toISOString();
        const ws =
          file.appProperties?.notoWorkspace === "professional"
            ? "professional"
            : "personal";

        await persistDocument({
          id: generateId(),
          title: remote.title ?? file.name,
          content: remote.content,
          plainText,
          workspace: ws,
          folderId: null,
          tags: [],
          isFavorite: false,
          wordCount: countWords(plainText),
          createdAt: remote.modifiedTime ?? now,
          updatedAt: remote.modifiedTime ?? now,
          lastOpenedAt: now,
          deletedAt: null,
          driveDocId: file.id,
          driveFolderId: remote.parents?.[0] ?? null,
          driveWebViewLink: remote.webViewLink ?? file.webViewLink ?? null,
          remoteModifiedTime: remote.modifiedTime ?? file.modifiedTime,
          remoteRevisionId: remote.revisionId ?? null,
          lastSyncedAt: now,
          syncStatus: "saved",
          syncError: null,
          dirty: false,
          createIdempotencyKey: null,
        });
        imported += 1;
      }

      return { imported, updated };
    } catch (err) {
      return {
        imported: 0,
        updated: 0,
        error: err instanceof Error ? err.message : "Failed to pull from Google Drive.",
      };
    }
  }, [persistDocument]);

  const updateSettings = React.useCallback(
    async (patch: Partial<AppSettings>) => {
      const next = { ...settings, ...patch };
      setSettings(next);
      await notoDB.saveSettings(next);
      if (patch.theme) {
        setTheme(patch.theme);
      }
    },
    [settings, setTheme]
  );

  return (
    <WorkspaceContext.Provider
      value={{
        ready,
        documents,
        folders,
        settings,
        session,
        online,
        activeConflict,
        dismissConflict: () => setActiveConflict(null),
        refreshSession,
        disconnectGoogle,
        pullFromGoogleDrive,
        createDocument,
        updateDocumentLocal,
        markDocumentOpened,
        renameDocument,
        duplicateDocument,
        moveDocument,
        toggleFavorite,
        addTag,
        removeTag,
        trashDocument,
        restoreDocument,
        deleteDocumentPermanently,
        syncDocumentNow,
        acceptRemoteConflict,
        createFolder,
        renameFolder,
        deleteFolder,
        updateSettings,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const ctx = React.useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error("useWorkspace must be used within WorkspaceProvider");
  }
  return ctx;
}
