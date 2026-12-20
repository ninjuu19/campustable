import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { handle } from "@/lib/api/handler";
import { finishSwiggyLogin } from "@/lib/swiggy/oauth";

const STATE_COOKIE = "ct_swiggy_state";

/** Swiggy redirects here with ?code&state; the state must match the httpOnly cookie. */
export const GET = handle(async (req: Request) => {
  const url = new URL(req.url);
  const back = new URL("/ops", url.origin);
  const err = url.searchParams.get("error");
  try {
    if (err) throw new Error(url.searchParams.get("error_description") ?? err);
    const code = url.searchParams.get("code");
    if (!code) throw new Error("Swiggy didn't send a login code");
    const jar = await cookies();
    await finishSwiggyLogin(code, url.searchParams.get("state") ?? "", jar.get(STATE_COOKIE)?.value);
    back.searchParams.set("swiggy", "connected");
  } catch (e) {
    back.searchParams.set("swiggy", "error");
    back.searchParams.set("msg", (e instanceof Error ? e.message : String(e)).slice(0, 160));
  }
  const res = NextResponse.redirect(back);
  res.cookies.delete({ name: STATE_COOKIE, path: "/api/swiggy" });
  return res;
});
