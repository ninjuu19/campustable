import type { SwiggyAdapter } from "@/lib/swiggy/adapter";
import { DEMO_MENU } from "@/lib/swiggy/demo";
import { log, newId } from "@/lib/store";
import type { Batch, DB, SubOrder } from "@/lib/store/types";
import { addMinutes } from "@/lib/time";
import { memoryClaims, type Claims } from "./claims";
import { assignShelves } from "./pickup";
import { ensureMinOrder, splitOrders, toCartItems, verifyAndResplit, type Bin, type Line } from "./splitOrders";

/** Place each kitchen's sub-orders this long before the meal (adjustable). */
export const PLACE_BEFORE_MEAL_MIN = 60;

/**
 * 4 pm cutoff: close every slot whose `closes_at` has passed, group its add-ons by
 * kitchen → one batch per kitchen → split into ≤₹1000 sub-orders (verified against the
 * real cart) → assign rack shelves. Batches then wait for the committee's confirmation.
 */
export async function runCutoff(db: DB, adapter: SwiggyAdapter, at: Date, claims: Claims = memoryClaims) {
  const closed: string[] = [];
  for (const slot of db.topup_slots) {
    if (slot.status !== "open" || new Date(slot.closes_at) > at) continue;
    if (!(await claims.claimSlotClose(slot.id))) continue;
    slot.status = "closed";
    const menu = db.mess_menus.find((m) => m.id === slot.mess_menu_id)!;
    const hostel = db.hostels.find((h) => h.id === menu.hostel_id)!;
    const orders = db.topup_orders.filter((o) => o.slot_id === slot.id && o.status === "confirmed");
    const byKitchen = Map.groupBy(orders, (o) => o.restaurant_id);
    const shelves = assignShelves([...byKitchen.keys()], hostel.rack_shelves);

    for (const [restaurantId, rows] of byKitchen) {
      const batch: Batch = {
        id: newId("bat"),
        source: "topup",
        source_id: slot.id,
        label: `${menu.meal} add-ons`,
        restaurant_id: restaurantId,
        restaurant_name: rows[0].restaurant_name,
        scheduled_place_at: addMinutes(new Date(menu.meal_time), -PLACE_BEFORE_MEAL_MIN).toISOString(),
        status: "awaiting_confirmation",
        shelf: shelves.get(restaurantId) ?? null,
        confirmed_by: null,
        confirmed_at: null,
        plan_version: null,
      };
      const lines: Line[] = rows.map((o) => ({ key: o.id, menuItemId: o.menu_item_id, name: o.item_name, price: o.price, qty: o.qty }));
      const subs = await buildSubOrders(adapter, batch, hostel.mess_drop_address_id, lines);
      db.batches.push(batch);
      db.sub_orders.push(...subs);
      for (const o of rows) {
        o.status = "batched";
        o.shelf = batch.shelf;
      }
      log(db, "batch", `${batch.restaurant_name}: ${rows.length} add-ons → ${subs.length} Swiggy orders (shelf ${batch.shelf})`, at);
    }
    slot.status = "batched";
    closed.push(slot.id);
  }
  return closed;
}

/** Split, fix minimum-order, then verify every bin's to_pay with get_food_cart. */
export async function buildSubOrders(adapter: SwiggyAdapter, batch: Batch, addressId: string, lines: Line[]): Promise<SubOrder[]> {
  const restaurants = await adapter.searchRestaurants({ addressId });
  const minOrder = restaurants.find((r) => r.id === batch.restaurant_id)?.minOrder ?? 0;
  const menu = await adapter.getMenu({ addressId, restaurantId: batch.restaurant_id }).catch(() => DEMO_MENU);
  const cheapest = menu.filter((m) => m.restaurantId === batch.restaurant_id).sort((a, b) => a.price - b.price)[0];

  const packed = splitOrders(lines);
  const { bins } = ensureMinOrder(
    packed,
    minOrder,
    cheapest ? { menuItemId: cheapest.id, name: `${cheapest.name} (min-order top-up)`, price: cheapest.price } : undefined,
  );

  const quote = async (bin: Bin) => {
    await adapter.flushCart();
    const cart = await adapter.updateCart({
      addressId,
      restaurantId: batch.restaurant_id,
      restaurantName: batch.restaurant_name,
      cartItems: toCartItems(bin.lines),
    });
    return cart.to_pay;
  };
  const verified = await verifyAndResplit(bins, quote);
  await adapter.flushCart();

  return verified.bins.map((bin, i) => {
    const byItem = new Map<string, { menu_item_id: string; name: string; price: number; quantity: number }>();
    for (const l of bin.lines) {
      const e = byItem.get(l.menuItemId) ?? { menu_item_id: l.menuItemId, name: l.name, price: l.price, quantity: 0 };
      e.quantity += l.qty;
      byItem.set(l.menuItemId, e);
    }
    return {
      id: newId("sub"),
      batch_id: batch.id,
      idempotency_key: `${batch.id}:${i + 1}`,
      cart: [...byItem.values()],
      line_keys: bin.lines.map((l) => l.key),
      item_total: bin.subtotal,
      to_pay: verified.toPay[i],
      swiggy_order_id: null,
      status: "pending",
      eta_text: null,
      last_polled_at: null,
      error: null,
      attempts: 0,
      attempt_started_at: null,
    } satisfies SubOrder;
  });
}

/** The committee's explicit confirmation tap — required before anything is placed. */
export function confirmSlotBatches(db: DB, slotId: string, by: string, at: Date) {
  const batches = db.batches.filter((b) => b.source === "topup" && b.source_id === slotId && b.status === "awaiting_confirmation");
  for (const b of batches) {
    b.status = "confirmed";
    b.confirmed_by = by;
    b.confirmed_at = at.toISOString();
  }
  if (batches.length) log(db, "confirm", `Committee confirmed ${batches.length} kitchen batches`, at);
  return batches.length;
}
