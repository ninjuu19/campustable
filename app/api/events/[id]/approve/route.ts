import { z } from "zod";
import { handle } from "@/lib/api/handler";
import { approvePlan, ownEvent } from "@/lib/events";
import { getViewer, requireRole, withState } from "@/lib/state";

const Body = z.object({ planId: z.string().min(1), confirm: z.literal(true) });

/** The organiser's explicit one-time approval; schedules every meal's orders. */
export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const body = Body.parse(await req.json());
  return withState(async ({ db }) => {
    const v = requireRole(await getViewer(db), "organiser");
    await approvePlan(db, ownEvent(db, id, v.profileId), body.planId, v.profileId);
    return { ok: true };
  });
});
