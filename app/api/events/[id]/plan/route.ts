import { z } from "zod";
import { handle } from "@/lib/api/handler";
import { generatePlan, ownEvent } from "@/lib/events";
import { getViewer, requireRole, withState } from "@/lib/state";

const Body = z.object({ exclude: z.array(z.string()).max(8).optional() });

/** Generate / regenerate the AI meal plan (optionally swapping out kitchens). */
export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const body = Body.parse(await req.json().catch(() => ({})));
  return withState(async ({ db }) => {
    const v = requireRole(await getViewer(db), "organiser");
    const row = await generatePlan(db, ownEvent(db, id, v.profileId), { exclude: body.exclude });
    return { ok: true, planId: row.id, version: row.version };
  });
});
