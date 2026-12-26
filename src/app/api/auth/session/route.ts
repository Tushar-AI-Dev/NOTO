import { NextResponse } from "next/server";
import { isGoogleConfigured } from "@/lib/google/config";
import { getSession } from "@/lib/google/session";

export async function GET() {
  const configured = isGoogleConfigured();
  if (!configured) {
    return NextResponse.json({
      authenticated: false,
      configured: false,
      user: null,
      rootFolderId: null,
    });
  }

  const session = await getSession();
  if (!session) {
    return NextResponse.json({
      authenticated: false,
      configured: true,
      user: null,
      rootFolderId: null,
    });
  }

  return NextResponse.json({
    authenticated: true,
    configured: true,
    user: session.user,
    rootFolderId: session.rootFolderId ?? null,
  });
}
