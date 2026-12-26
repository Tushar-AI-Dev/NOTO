import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { google } from "googleapis";
import {
  OAUTH_STATE_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  getGoogleConfig,
} from "@/lib/google/config";
import { createOAuthClient } from "@/lib/google/oauth";
import { encryptSessionPayload } from "@/lib/google/session";
import { ensureNotoRootAndWorkspaceFolder } from "@/lib/google/drive";

function safeCompareState(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function redirectAndClearState(targetUrl: string): NextResponse {
  const response = NextResponse.redirect(targetUrl);
  response.cookies.delete(OAUTH_STATE_COOKIE_NAME);
  return response;
}

export async function GET(req: NextRequest) {
  const { appUrl } = getGoogleConfig();
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  const error = req.nextUrl.searchParams.get("error");

  if (error) {
    return redirectAndClearState(
      `${appUrl}/auth?error=${encodeURIComponent(error.slice(0, 100))}`
    );
  }

  const storedRaw = req.cookies.get(OAUTH_STATE_COOKIE_NAME)?.value ?? "";
  const storedStates = storedRaw.split(".").filter((s) => s.length >= 24);
  const stateMatches =
    Boolean(state) &&
    storedStates.some((expected) => safeCompareState(state!, expected));

  if (!code || !state || !stateMatches) {
    return redirectAndClearState(`${appUrl}/auth?error=invalid_oauth_state`);
  }

  try {
    const oauth2Client = createOAuthClient();
    const { tokens } = await oauth2Client.getToken(code);
    if (!tokens.access_token) {
      throw new Error("No access token returned by Google.");
    }
    oauth2Client.setCredentials(tokens);

    const oauth2 = google.oauth2({ version: "v2", auth: oauth2Client });
    const profileRes = await oauth2.userinfo.get();
    const profile = profileRes.data;

    let rootFolderId: string | null = null;
    try {
      const drive = google.drive({ version: "v3", auth: oauth2Client });
      const ensured = await ensureNotoRootAndWorkspaceFolder(drive, "personal");
      rootFolderId = ensured.rootFolderId;
    } catch {
      // Non-fatal during sign-in; folder will be ensured on first sync.
    }

    const encrypted = encryptSessionPayload({
      user: {
        id: profile.id ?? "google-user",
        email: profile.email ?? "",
        name: profile.name ?? profile.email ?? "Google User",
        picture: profile.picture ?? undefined,
      },
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token ?? undefined,
      expiryDate: tokens.expiry_date ?? undefined,
      rootFolderId,
    });

    const response = redirectAndClearState(`${appUrl}/?connected=true`);
    response.cookies.set(SESSION_COOKIE_NAME, encrypted, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    return response;
  } catch {
    return redirectAndClearState(`${appUrl}/auth?error=oauth_callback_failed`);
  }
}
