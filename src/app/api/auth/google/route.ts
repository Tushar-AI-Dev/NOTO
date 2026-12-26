import crypto from "crypto";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  GOOGLE_OAUTH_SCOPES,
  OAUTH_STATE_COOKIE_NAME,
  isGoogleConfigured,
} from "@/lib/google/config";
import { createOAuthClient } from "@/lib/google/oauth";

export async function GET() {
  if (!isGoogleConfigured()) {
    return NextResponse.json(
      {
        error:
          "Google OAuth is not configured on the server. Add GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and SESSION_SECRET to .env.local.",
      },
      { status: 503 }
    );
  }

  const state = crypto.randomBytes(24).toString("base64url");
  const cookieStore = await cookies();
  const prevRaw = cookieStore.get(OAUTH_STATE_COOKIE_NAME)?.value ?? "";
  const prevStates = prevRaw
    .split(".")
    .filter((s) => s.length >= 24)
    .slice(-2);
  const nextStates = [...prevStates, state].join(".");

  const oauth2Client = createOAuthClient();
  const url = oauth2Client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: GOOGLE_OAUTH_SCOPES,
    state,
    include_granted_scopes: true,
  });

  // Attach the OAuth state cookie directly to the redirect response so
  // browsers/webviews always receive Set-Cookie on the 307 hop.
  const response = NextResponse.redirect(url);
  response.cookies.set(OAUTH_STATE_COOKIE_NAME, nextStates, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });

  return response;
}
