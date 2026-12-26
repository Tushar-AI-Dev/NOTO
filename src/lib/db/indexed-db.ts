import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import {
  DEFAULT_SETTINGS,
  type AppSettings,
  type NotoDocument,
  type NotoFolder,
  type SyncQueueItem,
} from "@/lib/types";

interface NotoDBSchema extends DBSchema {
  documents: {
    key: string;
    value: NotoDocument;
    indexes: {
      "by-updatedAt": string;
      "by-workspace": string;
      "by-folderId": string;
      "by-driveDocId": string;
    };
  };
  folders: {
    key: string;
    value: NotoFolder;
    indexes: {
      "by-workspace": string;
      "by-parentId": string;
    };
  };
  syncQueue: {
    key: string;
    value: SyncQueueItem;
    indexes: {
      "by-entityId": string;
      "by-nextRetryAt": number;
    };
  };
  meta: {
    key: string;
    value: { key: string; value: unknown };
  };
}

const DB_NAME = "noto-workspace-db";
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<NotoDBSchema>> | null = null;

function getDB(): Promise<IDBPDatabase<NotoDBSchema>> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("IndexedDB is only available in the browser."));
  }
  if (!dbPromise) {
    dbPromise = openDB<NotoDBSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains("documents")) {
          const docStore = db.createObjectStore("documents", { keyPath: "id" });
          docStore.createIndex("by-updatedAt", "updatedAt");
          docStore.createIndex("by-workspace", "workspace");
          docStore.createIndex("by-folderId", "folderId");
          docStore.createIndex("by-driveDocId", "driveDocId");
        }
        if (!db.objectStoreNames.contains("folders")) {
          const folderStore = db.createObjectStore("folders", { keyPath: "id" });
          folderStore.createIndex("by-workspace", "workspace");
          folderStore.createIndex("by-parentId", "parentId");
        }
        if (!db.objectStoreNames.contains("syncQueue")) {
          const queueStore = db.createObjectStore("syncQueue", { keyPath: "id" });
          queueStore.createIndex("by-entityId", "entityId");
          queueStore.createIndex("by-nextRetryAt", "nextRetryAt");
        }
        if (!db.objectStoreNames.contains("meta")) {
          db.createObjectStore("meta", { keyPath: "key" });
        }
      },
    });
  }
  return dbPromise;
}

export const notoDB = {
  async getAllDocuments(): Promise<NotoDocument[]> {
    const db = await getDB();
    const docs = await db.getAll("documents");
    return docs.sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
  },

  async getDocument(id: string): Promise<NotoDocument | undefined> {
    const db = await getDB();
    return db.get("documents", id);
  },

  async getDocumentByDriveId(driveDocId: string): Promise<NotoDocument | undefined> {
    const db = await getDB();
    return db.getFromIndex("documents", "by-driveDocId", driveDocId);
  },

  async putDocument(doc: NotoDocument): Promise<void> {
    const db = await getDB();
    await db.put("documents", doc);
  },

  async deleteDocument(id: string): Promise<void> {
    const db = await getDB();
    await db.delete("documents", id);
  },

  async getAllFolders(): Promise<NotoFolder[]> {
    const db = await getDB();
    const folders = await db.getAll("folders");
    return folders.sort((a, b) => a.name.localeCompare(b.name));
  },

  async putFolder(folder: NotoFolder): Promise<void> {
    const db = await getDB();
    await db.put("folders", folder);
  },

  async deleteFolder(id: string): Promise<void> {
    const db = await getDB();
    await db.delete("folders", id);
  },

  async getSyncQueue(): Promise<SyncQueueItem[]> {
    const db = await getDB();
    const items = await db.getAll("syncQueue");
    return items.sort((a, b) => a.nextRetryAt - b.nextRetryAt);
  },

  async putSyncQueueItem(item: SyncQueueItem): Promise<void> {
    const db = await getDB();
    await db.put("syncQueue", item);
  },

  async removeSyncQueueItem(id: string): Promise<void> {
    const db = await getDB();
    await db.delete("syncQueue", id);
  },

  async removeSyncQueueByEntity(entityId: string): Promise<void> {
    const db = await getDB();
    const tx = db.transaction("syncQueue", "readwrite");
    const index = tx.store.index("by-entityId");
    let cursor = await index.openCursor(entityId);
    while (cursor) {
      await cursor.delete();
      cursor = await cursor.continue();
    }
    await tx.done;
  },

  async getSettings(): Promise<AppSettings> {
    const db = await getDB();
    const row = await db.get("meta", "settings");
    if (!row || typeof row.value !== "object" || row.value === null) {
      return DEFAULT_SETTINGS;
    }
    return { ...DEFAULT_SETTINGS, ...(row.value as Partial<AppSettings>) };
  },

  async saveSettings(settings: AppSettings): Promise<void> {
    const db = await getDB();
    await db.put("meta", { key: "settings", value: settings });
  },

  async exportBackup(): Promise<{
    exportedAt: string;
    version: number;
    documents: NotoDocument[];
    folders: NotoFolder[];
    settings: AppSettings;
  }> {
    const [documents, folders, settings] = await Promise.all([
      this.getAllDocuments(),
      this.getAllFolders(),
      this.getSettings(),
    ]);
    return {
      exportedAt: new Date().toISOString(),
      version: 1,
      documents,
      folders,
      settings,
    };
  },
};
