import type { JSONContent } from "@tiptap/core";

export type WorkspaceType = "personal" | "professional";

export type SyncStatus =
  | "local"
  | "saving"
  | "saved"
  | "offline"
  | "error"
  | "conflict";

export interface NotoFolder {
  id: string;
  name: string;
  workspace: WorkspaceType;
  parentId: string | null;
  driveFolderId: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface NotoDocument {
  id: string;
  title: string;
  content: JSONContent;
  plainText: string;
  workspace: WorkspaceType;
  folderId: string | null;
  tags: string[];
  isFavorite: boolean;
  wordCount: number;
  createdAt: string;
  updatedAt: string;
  lastOpenedAt: string;
  deletedAt: string | null;

  // Google Drive & Docs sync metadata
  driveDocId: string | null;
  driveFolderId: string | null;
  driveWebViewLink: string | null;
  remoteModifiedTime: string | null;
  remoteRevisionId: string | null;
  lastSyncedAt: string | null;
  syncStatus: SyncStatus;
  syncError: string | null;
  dirty: boolean;
  createIdempotencyKey: string | null;
}

export interface SyncQueueItem {
  id: string;
  entityType: "document" | "folder";
  entityId: string;
  action: "create" | "update" | "move" | "trash" | "restore" | "delete";
  attempts: number;
  nextRetryAt: number;
  lastError: string | null;
  createdAt: string;
}

export interface ConflictInfo {
  documentId: string;
  localUpdatedAt: string;
  remoteModifiedTime: string;
  remoteTitle: string;
  remoteContent: JSONContent;
  remotePlainText: string;
  remoteRevisionId: string | null;
}

export interface GoogleUserSession {
  authenticated: boolean;
  configured: boolean;
  user: {
    id: string;
    email: string;
    name: string;
    picture?: string;
  } | null;
  rootFolderId?: string | null;
}

export type EditorFontStyle = "sans" | "serif";

export interface AppSettings {
  theme: "light" | "dark" | "system";
  editorFont: EditorFontStyle;
  editorWidth: "comfortable" | "wide";
  defaultWorkspace: WorkspaceType;
  autoSyncEnabled: boolean;
  autoSyncDelayMs: number;
}

export const DEFAULT_SETTINGS: AppSettings = {
  theme: "system",
  editorFont: "sans",
  editorWidth: "comfortable",
  defaultWorkspace: "personal",
  autoSyncEnabled: true,
  autoSyncDelayMs: 2500,
};

export const EMPTY_DOC_CONTENT: JSONContent = {
  type: "doc",
  content: [{ type: "paragraph" }],
};
