import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from "jose";
import { beforeAll, describe, expect, it } from "vitest";
import { createSessionCookie, verifyFirebaseIdToken, verifySessionCookie } from "@/lib/auth/session";
import { projectId } from "@/lib/firebase/admin";

// A stand-in for Google's securetoken keys: sign ID tokens locally, verify with a local JWKS.
let priv: CryptoKey;
let keys: ReturnType<typeof createLocalJWKSet>;
const now = () => Math.floor(Date.now() / 1000);

beforeAll(async () => {
  const kp = await generateKeyPair("RS256");
  priv = kp.privateKey;
  keys = createLocalJWKSet({ keys: [{ ...(await exportJWK(kp.publicKey)), kid: "k1", alg: "RS256", use: "sig" }] });
});

function idToken(over: { iss?: string; aud?: string; sub?: string; authTime?: number; exp?: number } = {}) {
  const pid = projectId();
  const t = new SignJWT({ email: "student@college.ac.in", auth_time: over.authTime ?? now() - 30 })
    .setProtectedHeader({ alg: "RS256", kid: "k1" })
    .setIssuer(over.iss ?? `https://securetoken.google.com/${pid}`)
    .setAudience(over.aud ?? pid)
    .setIssuedAt()
    .setExpirationTime(over.exp ?? now() + 3600);
  if (over.sub !== "") t.setSubject(over.sub ?? "uid_123");
  return t.sign(priv);
}

describe("Firebase ID token check (no firebase-admin/auth)", () => {
  it("accepts a fresh token for this project", async () => {
    await expect(verifyFirebaseIdToken(await idToken(), { keys, maxAuthAgeS: 300 })).resolves.toMatchObject({ uid: "uid_123", email: "student@college.ac.in" });
  });
  it("rejects another project, a wrong issuer, expiry, a missing subject and a stale sign-in", async () => {
    await expect(verifyFirebaseIdToken(await idToken({ aud: "someone-elses-project" }), { keys })).rejects.toThrow();
    await expect(verifyFirebaseIdToken(await idToken({ iss: "https://evil.example" }), { keys })).rejects.toThrow();
    await expect(verifyFirebaseIdToken(await idToken({ exp: now() - 10 }), { keys })).rejects.toThrow();
    await expect(verifyFirebaseIdToken(await idToken({ sub: "" }), { keys })).rejects.toThrow();
    await expect(verifyFirebaseIdToken(await idToken({ authTime: now() - 3600 }), { keys, maxAuthAgeS: 300 })).rejects.toThrow(/too old/);
  });
  it("rejects a token signed by a different key", async () => {
    const other = await generateKeyPair("RS256");
    const forged = await new SignJWT({ auth_time: now() }).setProtectedHeader({ alg: "RS256", kid: "k1" }).setIssuer(`https://securetoken.google.com/${projectId()}`).setAudience(projectId()).setSubject("uid_x").setIssuedAt().setExpirationTime("1h").sign(other.privateKey);
    await expect(verifyFirebaseIdToken(forged, { keys })).rejects.toThrow();
  });
});

describe("session cookie", () => {
  it("round-trips and rejects tampering", async () => {
    const cookie = await createSessionCookie({ uid: "uid_123", email: "student@college.ac.in", name: null, authTime: now() });
    await expect(verifySessionCookie(cookie)).resolves.toEqual({ uid: "uid_123", email: "student@college.ac.in", name: null });
    const [h, p, sig] = cookie.split(".");
    const evil = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(p, "base64url").toString()), sub: "admin" })).toString("base64url");
    await expect(verifySessionCookie(`${h}.${evil}.${sig}`)).rejects.toThrow();
  });
});
