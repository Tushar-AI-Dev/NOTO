import type { drive_v3 } from "googleapis";
import { NOTO_APP_PROPERTY_KEY, NOTO_ROOT_FOLDER_NAME } from "./config";
import type { WorkspaceType } from "@/lib/types";

export function escapeDriveQuery(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

export async function findOrCreateFolder(
  drive: drive_v3.Drive,
  name: string,
  parentId?: string | null,
  extraAppProps?: Record<string, string>
): Promise<string> {
  const escapedName = escapeDriveQuery(name);
  const parentClause = parentId ? `'${escapeDriveQuery(parentId)}' in parents` : `'root' in parents`;
  const query = `name = '${escapedName}' and mimeType = 'application/vnd.google-apps.folder' and ${parentClause} and trashed = false`;

  const existing = await drive.files.list({
    q: query,
    fields: "files(id, name)",
    spaces: "drive",
    pageSize: 5,
  });

  if (existing.data.files && existing.data.files.length > 0 && existing.data.files[0].id) {
    return existing.data.files[0].id;
  }

  const created = await drive.files.create({
    requestBody: {
      name,
      mimeType: "application/vnd.google-apps.folder",
      parents: parentId ? [parentId] : undefined,
      appProperties: {
        [NOTO_APP_PROPERTY_KEY]: "true",
        ...extraAppProps,
      },
    },
    fields: "id",
  });

  if (!created.data.id) {
    throw new Error(`Failed to create Drive folder "${name}".`);
  }
  return created.data.id;
}

export async function ensureNotoRootAndWorkspaceFolder(
  drive: drive_v3.Drive,
  workspace: WorkspaceType
): Promise<{ rootFolderId: string; workspaceFolderId: string }> {
  const rootFolderId = await findOrCreateFolder(drive, NOTO_ROOT_FOLDER_NAME, null, {
    notoRole: "root",
  });
  const workspaceName = workspace === "personal" ? "Personal" : "Professional";
  const workspaceFolderId = await findOrCreateFolder(drive, workspaceName, rootFolderId, {
    notoRole: "workspace",
    notoWorkspace: workspace,
  });
  return { rootFolderId, workspaceFolderId };
}

export async function listNotoManagedFiles(drive: drive_v3.Drive) {
  const res = await drive.files.list({
    q: `appProperties has { key='${NOTO_APP_PROPERTY_KEY}' and value='true' } and mimeType = 'application/vnd.google-apps.document'`,
    fields:
      "files(id, name, parents, modifiedTime, trashed, webViewLink, appProperties, version)",
    orderBy: "modifiedTime desc",
    pageSize: 100,
    spaces: "drive",
  });
  return res.data.files ?? [];
}

export async function getDriveFileMeta(drive: drive_v3.Drive, fileId: string) {
  const res = await drive.files.get({
    fileId,
    fields: "id, name, parents, modifiedTime, trashed, webViewLink, appProperties",
  });
  return res.data;
}

export async function renameDriveFile(
  drive: drive_v3.Drive,
  fileId: string,
  name: string
) {
  const res = await drive.files.update({
    fileId,
    requestBody: { name },
    fields: "id, name, modifiedTime, webViewLink",
  });
  return res.data;
}

export async function moveDriveFile(
  drive: drive_v3.Drive,
  fileId: string,
  addParentId: string,
  removeParentId?: string
) {
  let removeParents = removeParentId;
  if (!removeParents) {
    const meta = await drive.files.get({ fileId, fields: "parents" });
    removeParents = (meta.data.parents ?? []).join(",");
  }
  const res = await drive.files.update({
    fileId,
    addParents: addParentId,
    removeParents: removeParents || undefined,
    fields: "id, parents, modifiedTime",
  });
  return res.data;
}

export async function trashDriveFile(drive: drive_v3.Drive, fileId: string, trashed: boolean) {
  const res = await drive.files.update({
    fileId,
    requestBody: { trashed },
    fields: "id, trashed, modifiedTime",
  });
  return res.data;
}

export async function permanentlyDeleteDriveFile(drive: drive_v3.Drive, fileId: string) {
  await drive.files.delete({ fileId });
}
