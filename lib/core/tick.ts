import type { SwiggyAdapter } from "@/lib/swiggy/adapter";
import { log } from "@/lib/store";
import type { DB, TopupOrderStatus } from "@/lib/store/types";
import { runAt } from "@/lib/time";
import { memoryClaims, type Claims } from "./claims";
import { runCutoff } from "./cutoff";
import { placeSubOrder, pollSubOrder } from "./placement";

/**
 * One scheduler pass (Vercel Cron hits /api/cron/tick every minute; the UI's state
 * endpoint also runs it so the demo needs no cron):
 *   1. cutoff  2. place confirmed batches that are due  3. poll active orders (≥10 s)
 *   4. roll statuses up to students' add-ons.
 *
 * In demo mode, placements that were due earlier (the demo clock jumped past them) are
 * replayed at their scheduled time so the simulated lifecycle stays realistic.
 */
export async function tick(db: DB, adapter: SwiggyAdapter, at: Date, claims: Claims = memoryClaims) {
  await runCutoff(db, adapter, at, claims);

  const due = db.batches
    .filter((b) => (b.status === "confirmed" || b.status === "placing") && new Date(b.scheduled_place_at) <= at)
    .sort((a, b) => a.scheduled_place_at.localeCompare(b.scheduled_place_at));

  for (const batch of due) {
    const addressId = addressFor(db, batch.source, batch.source_id);
    if (!addressId) continue;
    batch.status = "placing";
    const subs = db.sub_orders.filter((s) => s.batch_id === batch.id);
    const placeAt = adapter.mode === "demo" ? new Date(batch.scheduled_place_at) : at;
    // One restaurant per cart → place this kitchen's sub-orders back-to-back.
    for (const sub of subs) {
      await runAt(placeAt, () => placeSubOrder(db, adapter, batch, sub, addressId, claims));
    }
    if (subs.every((s) => s.swiggy_order_id)) batch.status = "placed";
    else if (subs.some((s) => s.status === "failed")) {
      batch.status = subs.some((s) => s.swiggy_order_id) ? "placed" : "failed";
      log(db, "error", `${batch.restaurant_name}: ${subs.filter((s) => s.status === "failed").length} sub-order(s) need attention`, at);
    }
  }

  const realNow = Date.now();
  for (const sub of db.sub_orders) {
    try {
      await pollSubOrder(adapter, sub, realNow);
    } catch (e) {
      sub.error = e instanceof Error ? e.message : String(e);
    }
  }

  rollUp(db);
}

function addressFor(db: DB, source: "topup" | "event", sourceId: string): string | null {
  if (source === "topup") {
    const slot = db.topup_slots.find((s) => s.id === sourceId);
    const menu = slot && db.mess_menus.find((m) => m.id === slot.mess_menu_id);
    const hostel = menu && db.hostels.find((h) => h.id === menu.hostel_id);
    return hostel?.mess_drop_address_id ?? null;
  }
  const plan = db.meal_plans.find((p) => p.id === sourceId);
  return db.events.find((e) => e.id === plan?.event_id)?.drop_address_id ?? null;
}

const RANK: Record<TopupOrderStatus, number> = {
  confirmed: 0,
  batched: 1,
  placed: 2,
  on_the_way: 3,
  on_rack: 4,
  collected: 5,
  cancelled: -1,
};

/** Map sub-order progress onto each student's add-on (only ever forwards). */
function rollUp(db: DB) {
  for (const batch of db.batches) {
    const subs = db.sub_orders.filter((s) => s.batch_id === batch.id);
    if (subs.length && subs.every((s) => s.status === "DELIVERED")) batch.status = "delivered";
    if (batch.source !== "topup") continue;
    for (const sub of subs) {
      const next: TopupOrderStatus | null =
        sub.status === "DELIVERED" ? "on_rack" : sub.status === "PICKED_UP" ? "on_the_way" : sub.swiggy_order_id ? "placed" : null;
      if (!next) continue;
      for (const key of sub.line_keys) {
        const o = db.topup_orders.find((t) => t.id === key.split("#")[0]);
        if (o && RANK[next] > RANK[o.status]) o.status = next;
      }
    }
  }
  for (const slot of db.topup_slots) {
    const batches = db.batches.filter((b) => b.source === "topup" && b.source_id === slot.id);
    if (batches.length && batches.every((b) => b.status === "delivered")) slot.status = "delivered";
  }
}
