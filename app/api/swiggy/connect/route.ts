import { NextResponse } from "next/server";
import { handle } from "@/lib/api/handler";
import { requireSwiggyAdmin } from "@/lib/swiggy/guard";
import { startSwiggyLogin } from "@/lib/swiggy/oauth";

const SWIGGY_STATE_COOKIE = "ct_swiggy_state";

/** Ops → Connect Swiggy: OAuth 2.1 + PKCE (dynamic client registration on first use). */
export const GET = handle(async (req: Request) => {
  const v = await requireSwiggyAdmin(req);
  const origin = new URL(req.url).origin;
  const { url, state } = await startSwiggyLogin(origin, v.name);
  const res = NextResponse.redirect(new URL(url, origin));
  if (state) {
    res.cookies.set(SWIGGY_STATE_COOKIE, state, { httpOnly: true, sameSite: "lax", secure: origin.startsWith("https"), path: "/api/swiggy", maxAge: 600 });
  }
  return res;
});
