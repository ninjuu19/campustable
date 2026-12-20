import { cookies } from "next/headers";
import { z } from "zod";
import { handle } from "@/lib/api/handler";
import { createSessionCookie, SESSION_MAX_AGE_S, verifyFirebaseIdToken } from "@/lib/auth/session";
import { HttpError, SESSION_COOKIE, storeMode } from "@/lib/state";

const Body = z.object({ idToken: z.string().min(20) });

/** Exchange a fresh Firebase ID token (after email-link sign-in) for our httpOnly session cookie. */
export const POST = handle(async (req: Request) => {
  if (storeMode() !== "firebase") throw new HttpError(503, "Firebase isn't configured on this deployment");
  const { idToken } = Body.parse(await req.json());
  let id;
  try {
    id = await verifyFirebaseIdToken(idToken, { maxAuthAgeS: 5 * 60 });
  } catch (e) {
    throw new HttpError(401, e instanceof Error && /too old/.test(e.message) ? e.message : "That sign-in link didn't check out. Please request a new one.");
  }
  (await cookies()).set(SESSION_COOKIE, await createSessionCookie(id), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_S,
  });
  return { ok: true };
});

/** Sign out: drop the session cookie. */
export const DELETE = handle(async () => {
  (await cookies()).delete(SESSION_COOKIE);
  return { ok: true };
});
