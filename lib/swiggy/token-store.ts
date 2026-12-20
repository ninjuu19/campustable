import "server-only";
import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes } from "node:crypto";
import { adminDb, hasFirebaseAdmin, serverSecret } from "@/lib/firebase/admin";
import { readAppState, writeAppState } from "@/lib/store/firestore";

/**
 * Encrypted storage for the batch owner's Swiggy OAuth state (client registration,
 * tokens, pending PKCE verifier). AES-256-GCM; the key is TOKEN_ENCRYPTION_KEY if set,
 * otherwise derived (HKDF) from the server's Firebase private key, so no extra secret is
 * needed. Stored in Firestore app_state (security rules deny all client reads); falls
 * back to process memory when Firestore isn't configured.
 */
const DOC = "swiggy_oauth";

export type SwiggyOAuthState = {
  client?: Record<string, unknown>; // dynamic client registration result, stored unchanged
  tokens?: Record<string, unknown>; // OAuthTokens, stored unchanged
  tokensSavedAt?: string;
  pending?: { state: string; codeVerifier: string; redirectUrl: string; createdAt: string };
  connectedBy?: string;
  lastError?: string;
};

const g = globalThis as unknown as { __swiggyOAuth?: string; __swiggyKey?: Buffer };

export function encryptionKey(): Buffer {
  const env = process.env.TOKEN_ENCRYPTION_KEY?.trim();
  if (env) {
    const b = /^[0-9a-f]{64}$/i.test(env) ? Buffer.from(env, "hex") : Buffer.from(env, "base64");
    if (b.length === 32) return b;
    return createHash("sha256").update(env).digest();
  }
  const secret = serverSecret();
  if (secret) return Buffer.from(hkdfSync("sha256", secret, "campus-table", "swiggy-oauth-v1", 32));
  return (g.__swiggyKey ??= randomBytes(32)); // memory mode: tokens die with the process anyway
}

export function seal(value: unknown, key = encryptionKey()): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key, iv);
  const body = Buffer.concat([c.update(JSON.stringify(value), "utf8"), c.final()]);
  return ["v1", iv.toString("base64url"), c.getAuthTag().toString("base64url"), body.toString("base64url")].join(".");
}

export function unseal<T>(sealed: string, key = encryptionKey()): T {
  const [v, iv, tag, body] = sealed.split(".");
  if (v !== "v1" || !iv || !tag || !body) throw new Error("Unknown token format");
  const d = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64url"));
  d.setAuthTag(Buffer.from(tag, "base64url"));
  return JSON.parse(Buffer.concat([d.update(Buffer.from(body, "base64url")), d.final()]).toString("utf8")) as T;
}

export async function loadOAuthState(): Promise<SwiggyOAuthState> {
  const sealed = hasFirebaseAdmin() ? await readAppState<string>(adminDb(), DOC) : (g.__swiggyOAuth ?? null);
  if (!sealed) return {};
  try {
    return unseal<SwiggyOAuthState>(sealed);
  } catch {
    return {}; // key changed: treat as disconnected
  }
}

export async function saveOAuthState(s: SwiggyOAuthState): Promise<void> {
  const sealed = seal(s);
  if (hasFirebaseAdmin()) await writeAppState(adminDb(), DOC, sealed);
  else g.__swiggyOAuth = sealed;
}

export async function updateOAuthState(fn: (s: SwiggyOAuthState) => SwiggyOAuthState): Promise<SwiggyOAuthState> {
  const next = fn(await loadOAuthState());
  await saveOAuthState(next);
  return next;
}
