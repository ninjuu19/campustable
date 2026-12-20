import { z } from "zod";
import { handle } from "@/lib/api/handler";
import { confirmSlotBatches } from "@/lib/core/cutoff";
import { getViewer, HttpError, requireRole, withState } from "@/lib/state";
import { now } from "@/lib/time";

const Body = z.object({ slotId: z.string().min(1), confirm: z.literal(true) });

/** The required explicit confirmation before any place_food_order. */
export const POST = handle(async (req: Request) => {
  const body = Body.parse(await req.json());
  return withState(async ({ db }) => {
    const v = requireRole(await getViewer(db), "committee");
    const slot = db.topup_slots.find((s) => s.id === body.slotId);
    const menu = slot && db.mess_menus.find((m) => m.id === slot.mess_menu_id);
    if (!slot || !menu || menu.hostel_id !== v.hostelId) throw new HttpError(404, "Slot not found");
    const n = confirmSlotBatches(db, slot.id, v.profileId, now());
    if (!n) throw new HttpError(409, "Nothing awaiting confirmation");
    return { ok: true, confirmed: n };
  });
});
