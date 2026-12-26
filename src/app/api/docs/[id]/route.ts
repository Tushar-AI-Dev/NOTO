import { NextRequest, NextResponse } from "next/server";
import type { JSONContent } from "@tiptap/core";
import { getAuthenticatedGoogleClients } from "@/lib/google/oauth";
import { readGoogleDoc, updateGoogleDocContent } from "@/lib/google/docs";
import { updateDocRequestSchema } from "@/lib/validation";
import { verifySameOrigin, sanitizeApiError } from "@/lib/google/security";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { drive, docs } = await getAuthenticatedGoogleClients();
    const result = await readGoogleDoc({ drive, docs, documentId: id });
    return NextResponse.json(result);
  } catch (err) {
    const { message, status } = sanitizeApiError(err, "Failed to read Google Doc");
    return NextResponse.json({ error: message }, { status });
  }
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const csrfError = verifySameOrigin(req);
  if (csrfError) return csrfError;

  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = updateDocRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid update payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { drive, docs } = await getAuthenticatedGoogleClients();
    const result = await updateGoogleDocContent({
      drive,
      docs,
      documentId: id,
      title: parsed.data.title,
      content: parsed.data.content as JSONContent,
      baseModifiedTime: parsed.data.baseModifiedTime,
      forceOverwrite: parsed.data.forceOverwrite,
    });

    if (result.conflict) {
      return NextResponse.json(result, { status: 409 });
    }

    return NextResponse.json(result);
  } catch (err) {
    const { message, status } = sanitizeApiError(err, "Failed to update Google Doc");
    return NextResponse.json({ error: message }, { status });
  }
}
