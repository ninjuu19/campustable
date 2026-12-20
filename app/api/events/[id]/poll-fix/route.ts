import { z } from "zod";
import { handle } from "@/lib/api/handler";
import { ownEvent } from "@/lib/events";
import { getViewer, HttpError, requireRole, withState } from "@/lib/state";

const Body = z.object({ responseId: z.string().min(1), diet: z.enum(["veg", "nonveg", "jain", "vegan"]) });

/** One-tap fix for a low-confidence poll row. */
export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const body = Body.parse(await req.json());
  return withState(async ({ db }) => {
    const v = requireRole(await getViewer(db), "organiser");
    const ev = ownEvent(db, id, v.profileId);
    const row = db.diet_poll_responses.find((r) => r.id === body.responseId && r.event_id === ev.id);
    if (!row) throw new HttpError(404, "Response not found");
    row.parsed = { diet: body.diet, allergies: row.parsed?.allergies ?? [], notes: row.parsed?.notes ?? "", confidence: 1 };
    return { ok: true };
  });
});
