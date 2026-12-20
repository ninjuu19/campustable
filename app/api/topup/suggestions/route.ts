import { handle } from "@/lib/api/handler";
import { suggestMessTopups } from "@/lib/ai/planner";
import { GAP_QUERIES } from "@/lib/core/suggest";
import { getViewer, HttpError, requireRole, withState } from "@/lib/state";
import { getAdapter } from "@/lib/swiggy";
import type { MenuItem } from "@/lib/swiggy/types";
import { tonight } from "@/lib/views";

/** "Add some protein?" — 3–5 ₹30–70 items from OPEN kitchens near the mess door. */
export const GET = handle(async () =>
  withState(async ({ db }) => {
    const v = requireRole(await getViewer(db), "student");
    const t = tonight(db, v.hostelId ?? undefined);
    if (!t.menu || !t.hostel) throw new HttpError(404, "No mess menu entered for today yet");
    const adapter = getAdapter();
    const addressId = t.hostel.mess_drop_address_id;
    const restaurants = (await adapter.searchRestaurants({ addressId })).filter((r) => r.availabilityStatus === "OPEN");
    const seen = new Map<string, MenuItem>();
    for (const q of GAP_QUERIES) for (const m of await adapter.searchMenu({ addressId, query: q })) seen.set(m.id, m);
    // Gemini when configured (validated against this same menu data), else the rule-based suggester
    return suggestMessTopups({ messItems: t.menu.items, restaurants, menu: [...seen.values()], diet: "nonveg" });
  }),
);
