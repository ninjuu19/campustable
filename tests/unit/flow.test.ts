import { describe, expect, it } from "vitest";
import { confirmSlotBatches, runCutoff } from "@/lib/core/cutoff";
import { placeSubOrder } from "@/lib/core/placement";
import { tick } from "@/lib/core/tick";
import { buildSeed } from "@/lib/store/seed";
import { DemoSwiggyAdapter } from "@/lib/swiggy/demo";
import { ORDER_CAP } from "@/lib/swiggy/types";
import { istAt, istDate, setClockOverride } from "@/lib/time";

const DAY = "2026-12-21";
const at = (hhmm: string) => istAt(DAY, hhmm);

function setup() {
  setClockOverride(at("12:00"));
  const db = buildSeed(at("12:00"));
  const adapter = new DemoSwiggyAdapter({ isolated: true });
  return { db, adapter };
}

describe("4 pm cutoff", () => {
  it("does nothing before the cutoff", async () => {
    const { db, adapter } = setup();
    await runCutoff(db, adapter, at("15:59"));
    expect(db.topup_slots[0].status).toBe("open");
    expect(db.batches).toHaveLength(0);
  });

  it("merges add-ons into one batch per kitchen with every sub-order ≤ ₹1000", async () => {
    const { db, adapter } = setup();
    expect(istDate(at("12:00"))).toBe(DAY);
    await runCutoff(db, adapter, at("16:00"));
    const kitchens = new Set(db.topup_orders.map((o) => o.restaurant_id));
    expect(db.batches).toHaveLength(kitchens.size);
    expect(db.batches.every((b) => b.status === "awaiting_confirmation")).toBe(true);
    for (const s of db.sub_orders) {
      expect(s.to_pay).not.toBeNull();
      expect(s.to_pay!).toBeLessThanOrEqual(ORDER_CAP);
    }
    // every add-on ends up in exactly one sub-order
    const keys = db.sub_orders.flatMap((s) => s.line_keys.map((k) => k.split("#")[0])).filter((k) => !k.startsWith("filler"));
    expect(new Set(keys).size).toBe(db.topup_orders.length);
    expect(db.sub_orders.length).toBeGreaterThan(db.batches.length); // the ₹1000 cap forced splits
    expect(db.topup_slots[0].status).toBe("batched");
  });

  it("never places without the committee's confirmation", async () => {
    const { db, adapter } = setup();
    await runCutoff(db, adapter, at("16:00"));
    await tick(db, adapter, at("19:50"));
    expect(db.sub_orders.every((s) => s.swiggy_order_id === null)).toBe(true);
    const sub = db.sub_orders[0];
    await expect(placeSubOrder(db, adapter, db.batches[0], sub, "addr_hostel_b_mess")).rejects.toThrow(/confirmation/);
  });

  it("after confirmation, places at 7 pm and delivers by 7:50 pm", async () => {
    const { db, adapter } = setup();
    await runCutoff(db, adapter, at("16:00"));
    confirmSlotBatches(db, db.topup_slots[0].id, "com_demo", at("16:02"));
    setClockOverride(at("19:50"));
    await tick(db, adapter, at("19:50"));
    expect(db.sub_orders.every((s) => s.swiggy_order_id)).toBe(true);
    expect(db.sub_orders.every((s) => s.status === "DELIVERED")).toBe(true);
    expect(db.topup_orders.every((o) => o.status === "on_rack")).toBe(true);
    const orders = await adapter.getOrders();
    expect(orders).toHaveLength(db.sub_orders.length);
    expect(orders.every((o) => o.to_pay <= ORDER_CAP)).toBe(true);
  });
});

describe("idempotency after a simulated 5xx", () => {
  it("does not create a duplicate when the order went through upstream", async () => {
    const { db, adapter } = setup();
    await runCutoff(db, adapter, at("16:00"));
    confirmSlotBatches(db, db.topup_slots[0].id, "com_demo", at("16:02"));
    adapter.injectFault("placeOrder:5xx-after-commit");
    setClockOverride(at("19:00"));
    await tick(db, adapter, at("19:00"));
    await tick(db, adapter, at("19:01")); // a second pass must not re-place anything
    const orders = await adapter.getOrders();
    expect(orders).toHaveLength(db.sub_orders.length);
    expect(new Set(db.sub_orders.map((s) => s.swiggy_order_id)).size).toBe(db.sub_orders.length);
  });

  it("retries after a 5xx that did NOT go through, still exactly one order each", async () => {
    const { db, adapter } = setup();
    await runCutoff(db, adapter, at("16:00"));
    confirmSlotBatches(db, db.topup_slots[0].id, "com_demo", at("16:02"));
    adapter.injectFault("placeOrder:5xx-before-commit");
    setClockOverride(at("19:00"));
    await tick(db, adapter, at("19:00"));
    const pending = db.sub_orders.filter((s) => !s.swiggy_order_id);
    expect(pending).toHaveLength(1);
    await tick(db, adapter, at("19:01"));
    expect(db.sub_orders.every((s) => s.swiggy_order_id)).toBe(true);
    expect(await adapter.getOrders()).toHaveLength(db.sub_orders.length);
  });
});

describe("demo adapter hard rules", () => {
  it("enforces one restaurant per cart and the ₹1000 cap", async () => {
    const a = new DemoSwiggyAdapter({ isolated: true });
    await a.updateCart({ addressId: "addr_hostel_b_mess", restaurantId: "rst_101", restaurantName: "Lassi Junction", cartItems: [{ menu_item_id: "mi_101_1", quantity: 3 }] });
    await expect(
      a.updateCart({ addressId: "addr_hostel_b_mess", restaurantId: "rst_102", restaurantName: "Eggstation", cartItems: [{ menu_item_id: "mi_102_1", quantity: 1 }] }),
    ).rejects.toThrow(/another restaurant/);
    await a.flushCart();
    await a.updateCart({ addressId: "addr_hostel_b_mess", restaurantId: "rst_105", restaurantName: "Biryani", cartItems: [{ menu_item_id: "mi_105_1", quantity: 6 }] });
    await expect(a.placeOrder({ addressId: "addr_hostel_b_mess", paymentMethod: "Cash" })).rejects.toThrow(/1000/);
  });
});
