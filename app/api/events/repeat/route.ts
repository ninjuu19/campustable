import { z } from "zod";
import { handle } from "@/lib/api/handler";
import { repeatLastClubMeet } from "@/lib/events";
import { getViewer, requireRole, withState } from "@/lib/state";

const Body = z.object({ headcount: z.number().int().min(5).max(500).default(25) });

/** "Repeat last week's order for 25": clone the last club meet with saved diets + favourites. */
export const POST = handle(async (req: Request) => {
  const body = Body.parse(await req.json().catch(() => ({})));
  return withState(async ({ db }) => {
    const v = requireRole(await getViewer(db), "organiser");
    const { event, plan } = await repeatLastClubMeet(db, v.profileId, body.headcount);
    return { ok: true, id: event.id, planId: plan.id };
  });
});
