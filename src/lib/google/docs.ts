import type { docs_v1, drive_v3 } from "googleapis";
import type { JSONContent } from "@tiptap/core";
import { docsToTiptap, tiptapToDocsRequests } from "@/lib/editor/docs-converter";
import { NOTO_APP_PROPERTY_KEY } from "./config";
import { escapeDriveQuery } from "./drive";

export async function createNativeGoogleDoc(params: {
  drive: drive_v3.Drive;
  docs: docs_v1.Docs;
  title: string;
  parentFolderId: string;
  workspace: string;
  content?: JSONContent;
  idempotencyKey?: string;
}) {
  const { drive, docs, title, parentFolderId, workspace, content, idempotencyKey } = params;

  // Idempotency check to prevent duplicate document creation on retries
  if (idempotencyKey) {
    const safeKey = escapeDriveQuery(idempotencyKey);
    const existing = await drive.files.list({
      q: `appProperties has { key='notoIdempotencyKey' and value='${safeKey}' } and trashed = false`,
      fields: "files(id, name, modifiedTime, webViewLink, parents)",
      pageSize: 1,
    });
    const found = existing.data.files?.[0];
    if (found?.id) {
      return {
        id: found.id,
        name: found.name ?? title,
        modifiedTime: found.modifiedTime ?? new Date().toISOString(),
        webViewLink: found.webViewLink ?? `https://docs.google.com/document/d/${found.id}/edit`,
        revisionId: null as string | null,
        deduplicated: true,
      };
    }
  }

  const created = await drive.files.create({
    requestBody: {
      name: title,
      mimeType: "application/vnd.google-apps.document",
      parents: [parentFolderId],
      appProperties: {
        [NOTO_APP_PROPERTY_KEY]: "true",
        notoWorkspace: workspace,
        ...(idempotencyKey ? { notoIdempotencyKey: idempotencyKey } : {}),
      },
    },
    fields: "id, name, modifiedTime, webViewLink",
  });

  const docId = created.data.id;
  if (!docId) {
    throw new Error("Google Drive did not return a document ID.");
  }

  let revisionId: string | null = null;
  if (content) {
    const requests = tiptapToDocsRequests(content);
    if (requests.length > 0) {
      const updated = await docs.documents.batchUpdate({
        documentId: docId,
        requestBody: { requests },
      });
      revisionId = updated.data.writeControl?.requiredRevisionId ?? null;
    }
  }

  const meta = await drive.files.get({
    fileId: docId,
    fields: "id, name, modifiedTime, webViewLink",
  });

  return {
    id: docId,
    name: meta.data.name ?? title,
    modifiedTime: meta.data.modifiedTime ?? new Date().toISOString(),
    webViewLink:
      meta.data.webViewLink ?? `https://docs.google.com/document/d/${docId}/edit`,
    revisionId,
    deduplicated: false,
  };
}

export async function readGoogleDoc(params: {
  drive: drive_v3.Drive;
  docs: docs_v1.Docs;
  documentId: string;
}) {
  const { drive, docs, documentId } = params;
  const [docRes, fileRes] = await Promise.all([
    docs.documents.get({ documentId }),
    drive.files.get({
      fileId: documentId,
      fields: "id, name, modifiedTime, trashed, webViewLink, parents",
    }),
  ]);

  const content = docsToTiptap(docRes.data);
  return {
    id: documentId,
    title: docRes.data.title ?? fileRes.data.name ?? "Untitled document",
    content,
    revisionId: docRes.data.revisionId ?? null,
    modifiedTime: fileRes.data.modifiedTime ?? null,
    trashed: Boolean(fileRes.data.trashed),
    webViewLink:
      fileRes.data.webViewLink ??
      `https://docs.google.com/document/d/${documentId}/edit`,
    parents: fileRes.data.parents ?? [],
  };
}

export async function updateGoogleDocContent(params: {
  drive: drive_v3.Drive;
  docs: docs_v1.Docs;
  documentId: string;
  title?: string;
  content: JSONContent;
  baseModifiedTime?: string | null;
  forceOverwrite?: boolean;
}) {
  const { drive, docs, documentId, title, content, baseModifiedTime, forceOverwrite } = params;

  const [docRes, fileRes] = await Promise.all([
    docs.documents.get({ documentId }),
    drive.files.get({
      fileId: documentId,
      fields: "id, name, modifiedTime, webViewLink",
    }),
  ]);

  const remoteModifiedTime = fileRes.data.modifiedTime ?? null;

  // Conflict detection: never silently overwrite newer remote changes
  if (
    !forceOverwrite &&
    baseModifiedTime &&
    remoteModifiedTime &&
    new Date(remoteModifiedTime).getTime() > new Date(baseModifiedTime).getTime() + 2000
  ) {
    return {
      conflict: true as const,
      remoteTitle: docRes.data.title ?? fileRes.data.name ?? "Untitled document",
      remoteContent: docsToTiptap(docRes.data),
      remoteModifiedTime,
      remoteRevisionId: docRes.data.revisionId ?? null,
    };
  }

  // Determine end index of existing body content (must keep final trailing newline)
  const bodyContent = docRes.data.body?.content ?? [];
  const lastElement = bodyContent[bodyContent.length - 1];
  const docEndIndex = lastElement?.endIndex ?? 2;

  const requests: docs_v1.Schema$Request[] = [];
  if (docEndIndex > 2) {
    requests.push({
      deleteContentRange: {
        range: {
          startIndex: 1,
          endIndex: docEndIndex - 1,
        },
      },
    });
  }

  const insertRequests = tiptapToDocsRequests(content);
  requests.push(...insertRequests);

  let revisionId: string | null = docRes.data.revisionId ?? null;
  if (requests.length > 0) {
    const updateRes = await docs.documents.batchUpdate({
      documentId,
      requestBody: { requests },
    });
    revisionId = updateRes.data.writeControl?.requiredRevisionId ?? revisionId;
  }

  if (title && title !== fileRes.data.name) {
    await drive.files.update({
      fileId: documentId,
      requestBody: { name: title },
      fields: "id, name, modifiedTime",
    });
  }

  const latestMeta = await drive.files.get({
    fileId: documentId,
    fields: "id, name, modifiedTime, webViewLink",
  });

  return {
    conflict: false as const,
    id: documentId,
    title: latestMeta.data.name ?? title ?? "Untitled document",
    modifiedTime: latestMeta.data.modifiedTime ?? new Date().toISOString(),
    webViewLink:
      latestMeta.data.webViewLink ??
      `https://docs.google.com/document/d/${documentId}/edit`,
    revisionId,
  };
}
