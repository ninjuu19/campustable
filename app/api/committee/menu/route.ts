import { z } from "zod";
import { handle } from "@/lib/api/handler";
import { log } from "@/lib/store";
import { getViewer, HttpError, requireRole, withState } from "@/lib/state";
import { istAt, istDate, now } from "@/lib/time";

const HHMM = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const Body = z.object({
  meal: z.enum(["breakfast", "lunch", "dinner"]),
  items: z.array(z.string().trim().min(1).max(40)).min(1).max(12),
  mealTime: HHMM,
  cutoff: HHMM,
});

/** Mess committee enters/updates today's menu and cutoff for one meal. */
export const POST = handle(async (req: Request) => {
  const body = Body.parse(await req.json());
  return withState(async ({ db }) => {
    const v = requireRole(await getViewer(db), "committee");
    const date = istDate(now());
    const mealAt = istAt(date, body.mealTime);
    const cutoffAt = istAt(date, body.cutoff);
    if (cutoffAt >= mealAt) throw new HttpError(400, "Cutoff must be before the meal");
    const id = `menu_${v.hostelId}_${date}_${body.meal}`;
    let menu = db.mess_menus.find((m) => m.hostel_id === v.hostelId && m.date === date && m.meal === body.meal);
    if (menu) {
      const slot = db.topup_slots.find((s) => s.mess_menu_id === menu!.id);
      if (slot && slot.status !== "open") throw new HttpError(409, "This meal's slot is already closed");
      Object.assign(menu, { items: body.items, meal_time: mealAt.toISOString(), cutoff_at: cutoffAt.toISOString() });
      if (slot) slot.closes_at = cutoffAt.toISOString();
    } else {
      menu = { id, hostel_id: v.hostelId!, date, meal: body.meal, items: body.items, meal_time: mealAt.toISOString(), cutoff_at: cutoffAt.toISOString(), entered_by: v.profileId };
      db.mess_menus.push(menu);
      db.topup_slots.push({ id: `slot_${v.hostelId}_${date}_${body.meal}`, mess_menu_id: menu.id, status: "open", closes_at: cutoffAt.toISOString() });
    }
    log(db, "menu", `${body.meal}: ${body.items.join(", ")} · cutoff ${body.cutoff}`, now());
    return { ok: true };
  });
});
