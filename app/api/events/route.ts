import { z } from "zod";
import { handle } from "@/lib/api/handler";
import { createEvent } from "@/lib/events";
import { getViewer, HttpError, requireRole, withState } from "@/lib/state";

const Body = z.object({
  name: z.string().trim().min(2).max(60),
  headcount: z.number().int().min(5).max(1000),
  budget: z.number().int().min(500).max(500000),
  startsAt: z.iso.datetime({ offset: true }),
  endsAt: z.iso.datetime({ offset: true }),
  dropLabel: z.string().trim().min(2).max(60),
  type: z.enum(["hackathon", "club_meet"]),
});

/** Create an event; the drop point becomes a Swiggy address (create_address). */
export const POST = handle(async (req: Request) => {
  const b = Body.parse(await req.json());
  if (new Date(b.endsAt) <= new Date(b.startsAt)) throw new HttpError(400, "The event must end after it starts");
  return withState(async ({ db }) => {
    const v = requireRole(await getViewer(db), "organiser");
    const ev = await createEvent(db, v.profileId, { ...b, startsAt: new Date(b.startsAt), endsAt: new Date(b.endsAt) });
    return { ok: true, id: ev.id };
  });
});
