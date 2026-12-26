import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedGoogleClients } from "@/lib/google/oauth";
import {
  ensureNotoRootAndWorkspaceFolder,
  findOrCreateFolder,
} from "@/lib/google/drive";
import { ensureFolderRequestSchema } from "@/lib/validation";
import { verifySameOrigin, sanitizeApiError } from "@/lib/google/security";

export async function POST(req: NextRequest) {
  const csrfError = verifySameOrigin(req);
  if (csrfError) return csrfError;

  try {
    const body = await req.json();
    const parsed = ensureFolderRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid folder request", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { drive } = await getAuthenticatedGoogleClients();
    if (parsed.data.workspaceRootOnly || !parsed.data.name) {
      const ensured = await ensureNotoRootAndWorkspaceFolder(
        drive,
        parsed.data.workspace
      );
      return NextResponse.json({
        id: ensured.workspaceFolderId,
        rootFolderId: ensured.rootFolderId,
        parentId: ensured.rootFolderId,
      });
    }

    let parentId = parsed.data.parentDriveFolderId ?? null;
    if (!parentId) {
      const ensured = await ensureNotoRootAndWorkspaceFolder(
        drive,
        parsed.data.workspace
      );
      parentId = ensured.workspaceFolderId;
    }

    const folderId = await findOrCreateFolder(drive, parsed.data.name, parentId, {
      notoWorkspace: parsed.data.workspace,
    });

    return NextResponse.json({ id: folderId, parentId });
  } catch (err) {
    const { message, status } = sanitizeApiError(err, "Failed to create Drive folder");
    return NextResponse.json({ error: message }, { status });
  }
}
