import { codEligible, type SwiggyAdapter } from "@/lib/swiggy/adapter";
import { classifySwiggyError, withRetry } from "@/lib/swiggy/errors";
import { ORDER_CAP, PAYMENT_METHOD, TRACK_POLL_MIN_MS, type Order } from "@/lib/swiggy/types";
import { log } from "@/lib/store";
import type { Claims } from "./claims";
import { memoryClaims } from "./claims";
import type { Batch, DB, SubOrder } from "@/lib/store/types";
import { now } from "@/lib/time";

const MAX_ATTEMPTS = 3;

async function loadCart(adapter: SwiggyAdapter, batch: Batch, sub: SubOrder, addressId: string) {
  await adapter.flushCart(); // one restaurant per cart: always start clean
  await withRetry(() =>
    adapter.updateCart({
      addressId,
      restaurantId: batch.restaurant_id,
      restaurantName: batch.restaurant_name,
      cartItems: sub.cart.map((c) => ({ menu_item_id: c.menu_item_id, quantity: c.quantity })),
    }),
  );
  let cart = await withRetry(() => adapter.getCart({ addressId }));
  // Best COD-eligible coupon (never online-only offers in this prototype).
  try {
    const coupons = codEligible(await withRetry(() => adapter.fetchCoupons({ restaurantId: batch.restaurant_id, addressId })))
      .filter((c) => c.minOrder <= cart.item_total)
      .sort((a, b) => b.discount - a.discount);
    if (coupons[0]) cart = await adapter.applyCoupon({ restaurantId: batch.restaurant_id, addressId, couponCode: coupons[0].id });
  } catch {
    /* coupons are best-effort */
  }
  return cart;
}

/** Find an order upstream that matches an ambiguous attempt and isn't linked yet. */
async function reconcile(db: DB, adapter: SwiggyAdapter, batch: Batch, sub: SubOrder): Promise<Order | null> {
  if (!sub.attempt_started_at) return null;
  const since = new Date(sub.attempt_started_at).getTime() - 60_000;
  const linked = new Set(db.sub_orders.map((s) => s.swiggy_order_id).filter(Boolean));
  const orders = await withRetry(() => adapter.getOrders());
  return (
    orders.find(
      (o) =>
        !linked.has(o.orderId) &&
        o.restaurantId === batch.restaurant_id &&
        o.to_pay === sub.to_pay &&
        new Date(o.placedAt).getTime() >= since,
    ) ?? null
  );
}

function link(sub: SubOrder, o: Order) {
  sub.swiggy_order_id = o.orderId;
  sub.status = o.orderStatus === "PLACED" ? "placed" : o.orderStatus === "CANCELLED" ? "failed" : o.orderStatus;
  sub.eta_text = o.etaText;
  sub.error = null;
}

/**
 * Place one sub-order. `place_food_order` is NOT idempotent: the idempotency key lives on
 * our row, and after any ambiguous failure (5xx/timeout) we check `get_food_orders`
 * before ever retrying.
 */
export async function placeSubOrder(
  db: DB,
  adapter: SwiggyAdapter,
  batch: Batch,
  sub: SubOrder,
  addressId: string,
  claims: Claims = memoryClaims,
) {
  if (sub.swiggy_order_id) return; // already placed under this idempotency key
  if (batch.status !== "confirmed" && batch.status !== "placing") {
    throw new Error("Refusing to place an order without explicit confirmation");
  }

  if (sub.status === "placing") {
    const found = await reconcile(db, adapter, batch, sub);
    if (found) {
      link(sub, found);
      log(db, "reconcile", `${sub.idempotency_key}: found ${found.orderId} upstream, not re-placing`);
      return;
    }
  }
  if (sub.attempts >= MAX_ATTEMPTS) {
    sub.status = "failed";
    return;
  }

  const cart = await loadCart(adapter, batch, sub, addressId);
  const quotedToPay = sub.to_pay;
  sub.to_pay = cart.to_pay;
  if (cart.to_pay > ORDER_CAP) {
    sub.status = "failed";
    sub.error = `to_pay ₹${cart.to_pay} over ₹${ORDER_CAP}; needs re-split`;
    return;
  }

  const startedAt = now();
  if (!(await claims.claimSubOrder(sub, startedAt))) {
    // Another worker owns this sub-order: leave our copy untouched so we never save
    // stale values over theirs.
    sub.to_pay = quotedToPay;
    await adapter.flushCart();
    return;
  }
  sub.status = "placing";
  sub.attempts += 1;
  sub.attempt_started_at = startedAt.toISOString();
  try {
    const order = await adapter.placeOrder({ addressId, paymentMethod: PAYMENT_METHOD });
    link(sub, order);
    log(db, "placed", `${batch.restaurant_name}: ${order.orderId} · ₹${order.to_pay}`);
  } catch (e) {
    const err = classifySwiggyError(e);
    sub.error = err.message;
    if (err.ambiguous) {
      const found = await reconcile(db, adapter, batch, sub).catch(() => null);
      if (found) {
        link(sub, found);
        log(db, "reconcile", `${sub.idempotency_key}: ${err.message} but order ${found.orderId} exists — no duplicate`);
        return;
      }
      // leave as "placing": the next tick reconciles again before any retry
      log(db, "retry", `${sub.idempotency_key}: ${err.message}; will check get_food_orders before retrying`);
      return;
    }
    sub.status = "failed";
    log(db, "error", `${batch.restaurant_name}: ${err.kind} — ${err.message}`);
  }
}

/** Poll one active order. Never faster than every 10 s (real time). */
export async function pollSubOrder(adapter: SwiggyAdapter, sub: SubOrder, realNow = Date.now()) {
  if (!sub.swiggy_order_id || sub.status === "DELIVERED" || sub.status === "failed") return false;
  if (sub.last_polled_at && realNow - new Date(sub.last_polled_at).getTime() < TRACK_POLL_MIN_MS) return false;
  sub.last_polled_at = new Date(realNow).toISOString();
  const o = await withRetry(() => adapter.trackOrder({ orderId: sub.swiggy_order_id! }));
  link(sub, o);
  return true;
}
