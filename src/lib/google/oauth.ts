import { google } from "googleapis";
import { getGoogleConfig } from "./config";
import { getSession, setSession, type StoredGoogleSession } from "./session";

export function createOAuthClient() {
  const { clientId, clientSecret, redirectUri } = getGoogleConfig();
  return new google.auth.OAuth2(clientId, clientSecret, redirectUri);
}

export async function getAuthenticatedGoogleClients(): Promise<{
  session: StoredGoogleSession;
  drive: ReturnType<typeof google.drive>;
  docs: ReturnType<typeof google.docs>;
}> {
  const session = await getSession();
  if (!session) {
    throw new Error("UNAUTHORIZED");
  }

  const oauth2Client = createOAuthClient();
  oauth2Client.setCredentials({
    access_token: session.accessToken,
    refresh_token: session.refreshToken,
    expiry_date: session.expiryDate,
  });

  // Automatically refresh if expiring within 60 seconds
  const now = Date.now();
  const isExpiring = !session.expiryDate || session.expiryDate < now + 60_000;
  if (isExpiring && session.refreshToken) {
    const { credentials } = await oauth2Client.refreshAccessToken();
    oauth2Client.setCredentials(credentials);
    const updated: StoredGoogleSession = {
      ...session,
      accessToken: credentials.access_token ?? session.accessToken,
      refreshToken: credentials.refresh_token ?? session.refreshToken,
      expiryDate: credentials.expiry_date ?? session.expiryDate,
    };
    await setSession(updated);
    return {
      session: updated,
      drive: google.drive({ version: "v3", auth: oauth2Client }),
      docs: google.docs({ version: "v1", auth: oauth2Client }),
    };
  }

  return {
    session,
    drive: google.drive({ version: "v3", auth: oauth2Client }),
    docs: google.docs({ version: "v1", auth: oauth2Client }),
  };
}
