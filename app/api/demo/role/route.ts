import { cookies } from "next/headers";
import { z } from "zod";
import { handle } from "@/lib/api/handler";
import { DEMO_ROLE_COOKIE, demoSwitcherEnabled, HttpError } from "@/lib/state";

const Body = z.object({ role: z.enum(["student", "organiser", "committee", "ops"]).nullable() });

/** Judging mode: pick a demo role without signing in (DEMO_ROLE_SWITCHER=off disables). */
export const POST = handle(async (req: Request) => {
  if (!demoSwitcherEnabled()) throw new HttpError(403, "Demo role switcher is disabled");
  const { role } = Body.parse(await req.json());
  const jar = await cookies();
  if (role) jar.set(DEMO_ROLE_COOKIE, role, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 7 });
  else jar.delete(DEMO_ROLE_COOKIE);
  return { ok: true, role };
});
