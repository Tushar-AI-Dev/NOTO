import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedGoogleClients } from "@/lib/google/oauth";
import {
  listNotoManagedFiles,
  ensureNotoRootAndWorkspaceFolder,
} from "@/lib/google/drive";
import { createNativeGoogleDoc } from "@/lib/google/docs";
import { createDocRequestSchema } from "@/lib/validation";
import { verifySameOrigin, sanitizeApiError } from "@/lib/google/security";
import type { JSONContent } from "@tiptap/core";

export async function GET() {
  try {
    const { drive } = await getAuthenticatedGoogleClients();
    const files = await listNotoManagedFiles(drive);
    return NextResponse.json({ files });
  } catch (err) {
    const { message, status } = sanitizeApiError(err, "Failed to list Drive files");
    return NextResponse.json({ error: message }, { status });
  }
}

export async function POST(req: NextRequest) {
  const csrfError = verifySameOrigin(req);
  if (csrfError) return csrfError;

  try {
    const body = await req.json();
    const parsed = createDocRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { drive, docs } = await getAuthenticatedGoogleClients();
    let parentFolderId = parsed.data.parentFolderId ?? null;
    if (!parentFolderId) {
      const ensured = await ensureNotoRootAndWorkspaceFolder(
        drive,
        parsed.data.workspace
      );
      parentFolderId = ensured.workspaceFolderId;
    }

    const result = await createNativeGoogleDoc({
      drive,
      docs,
      title: parsed.data.title,
      parentFolderId,
      workspace: parsed.data.workspace,
      content: parsed.data.content as JSONContent | undefined,
      idempotencyKey: parsed.data.idempotencyKey,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    const { message, status } = sanitizeApiError(err, "Failed to create Google Doc");
    return NextResponse.json({ error: message }, { status });
  }
}
