import type { Batch, DB, MessMenu, SubOrder, TopupOrder, TopupSlot } from "@/lib/store/types";
import { DEMO_IDS } from "@/lib/store/seed";
import { fmtTime, istDate, now } from "@/lib/time";

/** View models returned by /api/state — only what each role may see. */

export function tonight(db: DB, hostelId: string = DEMO_IDS.hostel) {
  const date = istDate(now());
  const menus = db.mess_menus.filter((m) => m.hostel_id === hostelId && m.date === date);
  // the next meal that hasn't been served yet, else the last one today
  const menu =
    menus.filter((m) => new Date(m.meal_time) > now()).sort((a, b) => a.meal_time.localeCompare(b.meal_time))[0] ??
    menus.sort((a, b) => b.meal_time.localeCompare(a.meal_time))[0] ??
    null;
  const slot = menu ? (db.topup_slots.find((s) => s.mess_menu_id === menu.id) ?? null) : null;
  const hostel = db.hostels.find((h) => h.id === hostelId) ?? null;
  return { date, menu, slot, hostel };
}

function menuView(menu: MessMenu | null, slot: TopupSlot | null) {
  if (!menu) return null;
  return {
    id: menu.id,
    meal: menu.meal,
    items: menu.items,
    mealTime: menu.meal_time,
    cutoffAt: menu.cutoff_at,
    slotId: slot?.id ?? null,
    slotStatus: slot?.status ?? null,
    isOpen: Boolean(slot && slot.status === "open" && new Date(slot.closes_at) > now()),
  };
}

function trackFor(db: DB, order: TopupOrder) {
  const sub = db.sub_orders.find((s) => s.line_keys.some((k) => k.split("#")[0] === order.id)) ?? null;
  const batch = sub ? (db.batches.find((b) => b.id === sub.batch_id) ?? null) : null;
  return { sub, batch };
}

export function studentView(db: DB, studentId: string, hostelId: string | null) {
  const t = tonight(db, hostelId ?? DEMO_IDS.hostel);
  const mine = t.slot ? db.topup_orders.filter((o) => o.slot_id === t.slot!.id && o.student_id === studentId) : [];
  const first = mine[0];
  const track = first ? trackFor(db, first) : { sub: null, batch: null };
  return {
    hostel: t.hostel ? { name: t.hostel.name } : null,
    menu: menuView(t.menu, t.slot),
    orders: mine.map((o) => ({
      id: o.id,
      itemName: o.item_name,
      restaurantName: o.restaurant_name,
      price: o.price,
      qty: o.qty,
      isVeg: o.is_veg,
      status: o.status,
      createdAt: o.created_at,
    })),
    pickup: first
      ? {
          code: first.pickup_code,
          shelf: first.shelf,
          status: first.status,
          etaText: track.sub?.eta_text ?? null,
          swiggyStatus: track.sub?.status ?? null,
          batchStatus: track.batch?.status ?? null,
          scheduledAt: track.batch?.scheduled_place_at ?? null,
        }
      : null,
    dropLabel: t.hostel ? `${t.hostel.name} mess door` : "Mess door",
    now: now().toISOString(),
  };
}

function batchView(db: DB, b: Batch) {
  const subs = db.sub_orders.filter((s) => s.batch_id === b.id);
  return {
    id: b.id,
    restaurantName: b.restaurant_name,
    shelf: b.shelf,
    status: b.status,
    scheduledAt: b.scheduled_place_at,
    confirmedAt: b.confirmed_at,
    addOns: db.topup_orders.filter((o) => subs.some((s) => s.line_keys.some((k) => k.split("#")[0] === o.id))).length,
    subOrders: subs.map(subView),
    total: subs.reduce((a, s) => a + (s.to_pay ?? 0), 0),
  };
}

function subView(s: SubOrder) {
  return {
    id: s.id,
    key: s.idempotency_key,
    items: s.cart,
    itemTotal: s.item_total,
    toPay: s.to_pay,
    swiggyOrderId: s.swiggy_order_id,
    status: s.status,
    etaText: s.eta_text,
    error: s.error,
  };
}

export function committeeView(db: DB, hostelId: string) {
  const t = tonight(db, hostelId);
  const orders = t.slot ? db.topup_orders.filter((o) => o.slot_id === t.slot!.id) : [];
  const byItem = new Map<string, { name: string; restaurant: string; qty: number; price: number }>();
  for (const o of orders) {
    const e = byItem.get(o.menu_item_id) ?? { name: o.item_name, restaurant: o.restaurant_name, qty: 0, price: o.price };
    e.qty += o.qty;
    byItem.set(o.menu_item_id, e);
  }
  const batches = t.slot ? db.batches.filter((b) => b.source === "topup" && b.source_id === t.slot!.id) : [];
  return {
    hostel: t.hostel ? { id: t.hostel.id, name: t.hostel.name, shelves: t.hostel.rack_shelves } : null,
    date: t.date,
    menu: menuView(t.menu, t.slot),
    menusToday: db.mess_menus.filter((m) => m.hostel_id === hostelId && m.date === t.date).map((m) => ({ meal: m.meal, items: m.items, mealTime: m.meal_time, cutoffAt: m.cutoff_at })),
    addOnCount: orders.length,
    addOnTotal: orders.reduce((a, o) => a + o.price * o.qty, 0),
    items: [...byItem.values()].sort((a, b) => b.qty - a.qty),
    batches: batches.map((b) => batchView(db, b)),
    awaitingConfirmation: batches.some((b) => b.status === "awaiting_confirmation"),
    dropLabel: t.hostel ? `${t.hostel.name} mess door` : "",
    swiggyConnected: false,
    now: now().toISOString(),
  };
}

export function opsView(db: DB, hostelId: string) {
  const t = tonight(db, hostelId);
  const orders = t.slot ? db.topup_orders.filter((o) => o.slot_id === t.slot!.id && o.status !== "cancelled") : [];
  const batches = t.slot ? db.batches.filter((b) => b.source === "topup" && b.source_id === t.slot!.id) : [];
  const subs = db.sub_orders.filter((s) => batches.some((b) => b.id === s.batch_id));
  const kitchens = new Set(orders.map((o) => o.restaurant_id)).size;
  const event = db.events.filter((e) => e.type === "hackathon").sort((a, b) => a.starts_at.localeCompare(b.starts_at))[0];
  const meal = t.menu ? new Date(t.menu.meal_time) : null;
  const cutoff = t.menu ? new Date(t.menu.cutoff_at) : null;
  const m = (d: Date | null, mins: number) => (d ? new Date(d.getTime() + mins * 60_000).toISOString() : null);
  return {
    hostel: t.hostel?.name ?? "Hostel",
    meal: t.menu?.meal ?? null,
    stats: {
      addOns: orders.length,
      kitchens,
      swiggyOrders: subs.length,
      placed: subs.filter((s) => s.swiggy_order_id).length,
      dropPoints: 1,
      // ESTIMATE: one rider can usually carry a kitchen's back-to-back orders together;
      // Swiggy controls rider assignment, so we never claim this.
      riderTripsEstimate: kitchens,
    },
    slotStatus: t.slot?.status ?? null,
    awaitingConfirmation: batches.some((b) => b.status === "awaiting_confirmation"),
    nextEvent: event ? { name: event.name, startsAt: event.starts_at, drops: 3 } : null,
    timeline: [
      { at: cutoff?.toISOString() ?? null, label: "Slot closes" },
      { at: m(cutoff, 5), label: "Kitchens get exact counts" },
      { at: m(meal, -60), label: "Orders placed" },
      { at: m(meal, -30), label: "Pickup" },
      { at: m(meal, -10), label: "Batch on rack" },
      { at: meal?.toISOString() ?? null, label: "Students collect" },
    ],
    batches: batches.map((b) => batchView(db, b)),
    log: db.log.slice(0, 20),
    now: now().toISOString(),
  };
}

export { fmtTime };
