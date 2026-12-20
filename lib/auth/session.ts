import "server-only";
import { hkdfSync, randomBytes } from "node:crypto";
import { createRemoteJWKSet, jwtVerify, SignJWT, type JWTPayload } from "jose";
import { projectId, serverSecret } from "@/lib/firebase/admin";

/**
 * Sign-in without firebase-admin/auth. That module pulls in jwks-rsa → jose (ESM-only)
 * through a require() that Vercel's Node runtime refuses, which crashed every sign-in.
 *
 * 1. verifyFirebaseIdToken: the same checks Firebase documents for ID tokens: RS256
 *    signature against Google's published securetoken keys, iss/aud = this project,
 *    not expired, a subject, and a recent auth_time.
 * 2. Our own httpOnly session cookie: an HS256 JWT signed with SESSION_SECRET, or a key
 *    derived (HKDF) from the server's Firebase private key, so no extra secret is needed.
 */
const FIREBASE_KEYS = createRemoteJWKSet(new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"));
export const SESSION_MAX_AGE_S = 60 * 60 * 24 * 5;
const SESSION_ISSUER = "campus-table";

export type FirebaseIdentity = { uid: string; email: string | null; name: string | null; authTime: number };

export async function verifyFirebaseIdToken(idToken: string, opts: { maxAuthAgeS?: number; keys?: Parameters<typeof jwtVerify>[1] } = {}): Promise<FirebaseIdentity> {
  const pid = projectId();
  const { payload } = await jwtVerify(idToken, (opts.keys ?? FIREBASE_KEYS) as Parameters<typeof jwtVerify>[1], {
    algorithms: ["RS256"],
    issuer: `https://securetoken.google.com/${pid}`,
    audience: pid,
  });
  const p = payload as JWTPayload & { auth_time?: number; email?: string; name?: string };
  if (!p.sub) throw new Error("ID token has no subject");
  const authTime = Number(p.auth_time ?? 0);
  const now = Math.floor(Date.now() / 1000);
  if (!authTime || authTime > now + 60) throw new Error("ID token has an invalid auth_time");
  if (opts.maxAuthAgeS && now - authTime > opts.maxAuthAgeS) throw new Error("Sign-in is too old — please sign in again");
  return { uid: p.sub, email: p.email ?? null, name: p.name ?? null, authTime };
}

const g = globalThis as unknown as { __sessionKey?: Uint8Array };

function sessionKey(): Uint8Array {
  const env = process.env.SESSION_SECRET?.trim();
  if (env) return new TextEncoder().encode(env);
  const secret = serverSecret();
  if (secret) return new Uint8Array(hkdfSync("sha256", secret, "campus-table", "session-cookie-v1", 32));
  return (g.__sessionKey ??= new Uint8Array(randomBytes(32))); // memory mode: sessions die with the process
}

export async function createSessionCookie(id: FirebaseIdentity): Promise<string> {
  return new SignJWT({ email: id.email, name: id.name })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuer(SESSION_ISSUER)
    .setSubject(id.uid)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_S}s`)
    .sign(sessionKey());
}

export async function verifySessionCookie(cookie: string): Promise<{ uid: string; email: string | null; name: string | null }> {
  const { payload } = await jwtVerify(cookie, sessionKey(), { algorithms: ["HS256"], issuer: SESSION_ISSUER });
  if (!payload.sub) throw new Error("Session has no subject");
  const p = payload as JWTPayload & { email?: string | null; name?: string | null };
  return { uid: payload.sub, email: p.email ?? null, name: p.name ?? null };
}
