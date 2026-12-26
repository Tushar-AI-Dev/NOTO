import { NextRequest, NextResponse } from "next/server";

/**
 * Verifies Origin / Sec-Fetch-Site on state-changing API requests to protect
 * against cross-site request forgery (CSRF).
 */
export function verifySameOrigin(req: NextRequest): NextResponse | null {
  const origin = req.headers.get("origin");
  if (!origin) {
    return null;
  }

  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  const expectedAppUrl = process.env.NEXT_PUBLIC_APP_URL;

  try {
    const originHost = new URL(origin).host;
    const allowedHosts = new Set<string>();
    if (host) allowedHosts.add(host);
    if (expectedAppUrl) {
      allowedHosts.add(new URL(expectedAppUrl).host);
    }

    if (allowedHosts.size > 0 && !allowedHosts.has(originHost)) {
      return NextResponse.json(
        { error: "Cross-origin request rejected." },
        { status: 403 }
      );
    }
  } catch {
    return NextResponse.json({ error: "Invalid Origin header." }, { status: 403 });
  }

  return null;
}

/**
 * Converts unknown server errors into safe, client-facing messages without
 * leaking stack traces, OAuth tokens, or internal credentials.
 */
export function sanitizeApiError(
  err: unknown,
  fallback: string
): { message: string; status: number } {
  const raw = err instanceof Error ? err.message : "";
  if (raw === "UNAUTHORIZED") {
    return { message: "Authentication required. Please sign in with Google.", status: 401 };
  }
  if (raw.includes("invalid_grant") || raw.includes("Token has been expired or revoked")) {
    return {
      message: "Google session expired or was revoked. Please sign in again.",
      status: 401,
    };
  }
  if (raw.includes("File not found") || raw.includes("404")) {
    return { message: "The requested Google Drive item was not found.", status: 404 };
  }
  if (raw.includes("Rate Limit") || raw.includes("429") || raw.includes("Quota")) {
    return {
      message: "Google API rate limit reached. Please retry in a moment.",
      status: 429,
    };
  }
  return { message: fallback, status: 500 };
}
