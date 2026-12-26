import crypto from "crypto";
import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME, getGoogleConfig, isGoogleConfigured } from "./config";

export interface StoredGoogleSession {
  user: {
    id: string;
    email: string;
    name: string;
    picture?: string;
  };
  accessToken: string;
  refreshToken?: string;
  expiryDate?: number;
  rootFolderId?: string | null;
}

function deriveKey(secret: string): Buffer {
  return crypto.createHash("sha256").update(secret).digest();
}

export function encryptSessionPayload(data: StoredGoogleSession): string {
  const { sessionSecret } = getGoogleConfig();
  const key = deriveKey(sessionSecret);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const json = JSON.stringify(data);
  const encrypted = Buffer.concat([cipher.update(json, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return Buffer.concat([iv, authTag, encrypted]).toString("base64url");
}

export function decryptSessionPayload(token: string): StoredGoogleSession | null {
  try {
    if (!isGoogleConfigured()) return null;
    const { sessionSecret } = getGoogleConfig();
    const key = deriveKey(sessionSecret);
    const buf = Buffer.from(token, "base64url");
    if (buf.length < 28) return null;
    const iv = buf.subarray(0, 12);
    const authTag = buf.subarray(12, 28);
    const ciphertext = buf.subarray(28);
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]).toString("utf8");
    return JSON.parse(decrypted) as StoredGoogleSession;
  } catch {
    return null;
  }
}

export async function getSession(): Promise<StoredGoogleSession | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!raw) return null;
  return decryptSessionPayload(raw);
}

export async function setSession(session: StoredGoogleSession): Promise<void> {
  const cookieStore = await cookies();
  const encrypted = encryptSessionPayload(session);
  cookieStore.set(SESSION_COOKIE_NAME, encrypted, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30, // 30 days
  });
}

export async function clearSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}
