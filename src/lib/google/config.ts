export const GOOGLE_OAUTH_SCOPES = [
  "openid",
  "email",
  "profile",
  "https://www.googleapis.com/auth/drive.file",
];

export const SESSION_COOKIE_NAME = "noto_session";
export const OAUTH_STATE_COOKIE_NAME = "noto_oauth_state";
export const NOTO_ROOT_FOLDER_NAME = "Noto";
export const NOTO_APP_PROPERTY_KEY = "notoManaged";

export function isGoogleConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID &&
      process.env.GOOGLE_CLIENT_SECRET &&
      process.env.SESSION_SECRET &&
      process.env.SESSION_SECRET.length >= 32
  );
}

export function getGoogleConfig() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const redirectUri =
    process.env.GOOGLE_REDIRECT_URI ?? `${appUrl}/api/auth/callback`;
  const sessionSecret = process.env.SESSION_SECRET;

  if (!clientId || !clientSecret) {
    throw new Error(
      "Google OAuth is not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env.local."
    );
  }
  if (!sessionSecret || sessionSecret.length < 32) {
    throw new Error(
      "SESSION_SECRET must be set to a random string of at least 32 characters."
    );
  }

  return { clientId, clientSecret, redirectUri, sessionSecret, appUrl };
}
