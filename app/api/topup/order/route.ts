import { z } from "zod";
import { handle } from "@/lib/api/handler";
import { generatePickupCode } from "@/lib/core/pickup";
import { log, newId } from "@/lib/store";
import { getViewer, HttpError, requireRole, withState } from "@/lib/state";
import { getAdapter } from "@/lib/swiggy";
import { now } from "@/lib/time";
import { tonight } from "@/lib/views";

const Body = z.object({ menuItemId: z.string().min(1), qty: z.number().int().min(1).max(3) });

/** Pre-order an add-on before the cutoff. Price and kitchen come from the menu, never the client. */
export const POST = handle(async (req: Request) => {
  const body = Body.parse(await req.json());
  return withState(async ({ db }) => {
    const v = requireRole(await getViewer(db), "student");
    const t = tonight(db, v.hostelId ?? undefined);
    if (!t.menu || !t.slot || !t.hostel) throw new HttpError(404, "No mess menu for today");
    if (t.slot.status !== "open" || new Date(t.slot.closes_at) <= now()) throw new HttpError(409, "Slot closed — see you tomorrow");

    const adapter = getAdapter();
    const addressId = t.hostel.mess_drop_address_id;
    const restaurants = await adapter.searchRestaurants({ addressId });
    let item = null;
    for (const r of restaurants.filter((x) => x.availabilityStatus === "OPEN")) {
      item = (await adapter.getMenu({ addressId, restaurantId: r.id })).find((m) => m.id === body.menuItemId) ?? null;
      if (item) break;
    }
    if (!item) throw new HttpError(404, "That item isn't available right now");
    if (item.price < 30 || item.price > 70) throw new HttpError(400, "Top-ups are ₹30–70 items");
    const restaurant = restaurants.find((r) => r.id === item.restaurantId)!;

    const mine = db.topup_orders.filter((o) => o.slot_id === t.slot!.id && o.student_id === v.profileId && o.status !== "cancelled");
    if (mine.length >= 3) throw new HttpError(409, "Up to 3 add-ons per meal");
    const used = new Set(db.topup_orders.filter((o) => o.slot_id === t.slot!.id && o.student_id !== v.profileId).map((o) => o.pickup_code));
    const code = mine[0]?.pickup_code ?? generatePickupCode(used, Math.random, v.via === "demo" ? "4821" : undefined);

    const order = {
      id: newId("to"),
      slot_id: t.slot.id,
      student_id: v.profileId,
      student_name: v.name,
      restaurant_id: item.restaurantId,
      restaurant_name: restaurant.name,
      menu_item_id: item.id,
      item_name: item.name,
      price: item.price,
      qty: body.qty,
      is_veg: item.isVeg,
      pickup_code: code,
      shelf: null,
      status: "confirmed" as const,
      created_at: now().toISOString(),
    };
    db.topup_orders.push(order);
    log(db, "topup", `${v.name}: ${item.name} × ${body.qty}`, now());
    return { ok: true, order: { id: order.id, itemName: order.item_name, price: order.price, qty: order.qty, createdAt: order.created_at } };
  });
});
