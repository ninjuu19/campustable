import { cookies } from "next/headers";
import { z } from "zod";
import { handle } from "@/lib/api/handler";
import { adminAuth } from "@/lib/firebase/admin";
import { HttpError, SESSION_COOKIE, storeMode } from "@/lib/state";

const Body = z.object({ idToken: z.string().min(20) });
const FIVE_DAYS = 60 * 60 * 24 * 5 * 1000;

/** Exchange a fresh Firebase ID token (after email-link sign-in) for an httpOnly session cookie. */
export const POST = handle(async (req: Request) => {
  if (storeMode() !== "firebase") throw new HttpError(503, "Firebase isn't configured on this deployment");
  const { idToken } = Body.parse(await req.json());
  const decoded = await (await adminAuth()).verifyIdToken(idToken, true);
  if (Date.now() / 1000 - decoded.auth_time > 5 * 60) throw new HttpError(401, "Sign-in is too old — please sign in again");
  const cookie = await (await adminAuth()).createSessionCookie(idToken, { expiresIn: FIVE_DAYS });
  (await cookies()).set(SESSION_COOKIE, cookie, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: FIVE_DAYS / 1000,
  });
  return { ok: true };
});

/** Sign out: drop the cookie and revoke refresh tokens. */
export const DELETE = handle(async () => {
  const jar = await cookies();
  const session = jar.get(SESSION_COOKIE)?.value;
  jar.delete(SESSION_COOKIE);
  if (session && storeMode() === "firebase") {
    try {
      const { sub } = await (await adminAuth()).verifySessionCookie(session);
      await (await adminAuth()).revokeRefreshTokens(sub);
    } catch {
      /* already invalid */
    }
  }
  return { ok: true };
});
