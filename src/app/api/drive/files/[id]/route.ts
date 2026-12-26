import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedGoogleClients } from "@/lib/google/oauth";
import {
  moveDriveFile,
  permanentlyDeleteDriveFile,
  renameDriveFile,
  trashDriveFile,
} from "@/lib/google/drive";
import { driveFileActionSchema } from "@/lib/validation";
import { verifySameOrigin, sanitizeApiError } from "@/lib/google/security";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const csrfError = verifySameOrigin(req);
  if (csrfError) return csrfError;

  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = driveFileActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid file action", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { drive } = await getAuthenticatedGoogleClients();
    const { action, name, addParentId, removeParentId } = parsed.data;

    if (action === "rename") {
      if (!name) {
        return NextResponse.json({ error: "Name is required" }, { status: 400 });
      }
      const res = await renameDriveFile(drive, id, name);
      return NextResponse.json(res);
    }

    if (action === "move") {
      if (!addParentId) {
        return NextResponse.json(
          { error: "addParentId is required" },
          { status: 400 }
        );
      }
      const res = await moveDriveFile(drive, id, addParentId, removeParentId);
      return NextResponse.json(res);
    }

    if (action === "trash") {
      const res = await trashDriveFile(drive, id, true);
      return NextResponse.json(res);
    }

    const res = await trashDriveFile(drive, id, false);
    return NextResponse.json(res);
  } catch (err) {
    const { message, status } = sanitizeApiError(err, "Drive file action failed");
    return NextResponse.json({ error: message }, { status });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const csrfError = verifySameOrigin(req);
  if (csrfError) return csrfError;

  try {
    const { id } = await context.params;
    const { drive } = await getAuthenticatedGoogleClients();
    await permanentlyDeleteDriveFile(drive, id);
    return NextResponse.json({ deleted: true, id });
  } catch (err) {
    const { message, status } = sanitizeApiError(err, "Failed to delete Drive file");
    return NextResponse.json({ error: message }, { status });
  }
}
