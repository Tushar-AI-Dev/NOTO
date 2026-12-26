import { NextRequest, NextResponse } from "next/server";
import { clearSession } from "@/lib/google/session";
import { verifySameOrigin } from "@/lib/google/security";

export async function POST(req: NextRequest) {
  const csrfError = verifySameOrigin(req);
  if (csrfError) return csrfError;
  await clearSession();
  return NextResponse.json({ ok: true });
}
