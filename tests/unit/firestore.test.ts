import type { Firestore } from "firebase-admin/firestore";
import { describe, expect, it } from "vitest";
import { confirmSlotBatches } from "@/lib/core/cutoff";
import { tick } from "@/lib/core/tick";
import { firestoreClaims, loadDB, loadLog, persistDB, readAppState, reseed, writeAppState } from "@/lib/store/firestore";
import { buildSeed } from "@/lib/store/seed";
import { DemoSwiggyAdapter } from "@/lib/swiggy/demo";
import { ORDER_CAP } from "@/lib/swiggy/types";
import { istAt, setClockOverride } from "@/lib/time";
import { fakeFirestore } from "./support/fake-firestore";

const DAY = "2026-12-21";
const at = (t: string) => istAt(DAY, t);

/** One request: load → work → save (what withState does in Firebase mode). */
async function request(fs: Firestore, work: (db: Awaited<ReturnType<typeof loadDB>>["db"]) => Promise<void>) {
  const { db, snap } = await loadDB(fs);
  await loadLog(fs, db);
  await work(db);
  return persistDB(fs, db, snap);
}

describe("Firestore store", () => {
  it("seeds, round-trips every table and only rewrites changed docs", async () => {
    const fake = fakeFirestore();
    const fs = fake as unknown as Firestore;
    const seed = buildSeed(at("12:00"));
    await reseed(fs, seed);
    const { db } = await loadDB(fs);
    expect(db.topup_orders).toHaveLength(63);
    expect(db.diet_poll_responses).toHaveLength(118);
    expect(db.profiles.find((p) => p.id === "stu_demo")?.roll_no).toBe("2408020002");
    const before = fake.writes;
    const n = await request(fs, async (d) => {
      d.topup_orders[0].qty = 3;
    });
    expect(n).toBe(1);
    expect(fake.writes - before).toBe(1);
  });

  it("runs the full evening across separate requests with no duplicate orders", async () => {
    const fs = fakeFirestore() as unknown as Firestore;
    await reseed(fs, buildSeed(at("12:00")));
    const claims = firestoreClaims(fs);
    const adapter = new DemoSwiggyAdapter({ isolated: true });

    // 4:00 pm — cutoff (batches persist as awaiting confirmation)
    setClockOverride(at("16:00"));
    await request(fs, (db) => tick(db, adapter, at("16:00"), claims));
    // a second worker running the same cutoff concurrently must not double-batch
    await request(fs, (db) => tick(db, adapter, at("16:00"), claims));
    let { db } = await loadDB(fs);
    expect(db.batches).toHaveLength(3);
    expect(db.topup_slots[0].status).toBe("batched");
    expect(db.sub_orders.every((s) => s.to_pay! <= ORDER_CAP)).toBe(true);

    // committee confirms
    await request(fs, async (d) => void confirmSlotBatches(d, d.topup_slots[0].id, "com_demo", at("16:02")));

    // 7:50 pm — two workers race the scheduler
    setClockOverride(at("19:50"));
    await Promise.all([
      request(fs, (d) => tick(d, adapter, at("19:50"), claims)),
      request(fs, (d) => tick(d, adapter, at("19:50"), claims)),
    ]);
    ({ db } = await loadDB(fs));
    const orders = await adapter.getOrders();
    expect(orders).toHaveLength(db.sub_orders.length); // exactly one Swiggy order per sub-order
    expect(db.sub_orders.every((s) => s.swiggy_order_id)).toBe(true);

    // later passes must never re-place anything, and statuses catch up
    await new Promise((r) => setTimeout(r, 10));
    for (const t of ["19:51", "19:52"]) await request(fs, (d) => tick(d, adapter, at(t), claims));
    ({ db } = await loadDB(fs));
    expect(await adapter.getOrders()).toHaveLength(db.sub_orders.length);
    expect(new Set(db.sub_orders.map((s) => s.swiggy_order_id)).size).toBe(db.sub_orders.length);
    expect(db.sub_orders.every((s) => s.attempts === 1)).toBe(true);
    expect(db.topup_orders.every((o) => ["placed", "on_the_way", "on_rack"].includes(o.status))).toBe(true);
  });

  it("claims a sub-order exactly once", async () => {
    const fs = fakeFirestore() as unknown as Firestore;
    const sub = {
      id: "sub_1", batch_id: "b", idempotency_key: "b:1", cart: [], line_keys: [], item_total: 0, to_pay: 100,
      swiggy_order_id: null, status: "pending" as const, eta_text: null, last_polled_at: null, error: null, attempts: 0, attempt_started_at: null,
    };
    await fs.collection("sub_orders").doc("sub_1").set(sub);
    const claims = firestoreClaims(fs);
    const results = await Promise.all([claims.claimSubOrder(sub, new Date()), claims.claimSubOrder(sub, new Date())]);
    expect(results.filter(Boolean)).toHaveLength(1);
  });

  it("stores app state such as the demo clock", async () => {
    const fs = fakeFirestore() as unknown as Firestore;
    await writeAppState(fs, "demo_clock", { override: "2026-12-21T10:30:00.000Z", setAt: 1 });
    expect(await readAppState(fs, "demo_clock")).toEqual({ override: "2026-12-21T10:30:00.000Z", setAt: 1 });
  });
});
