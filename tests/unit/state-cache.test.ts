import type { Firestore } from "firebase-admin/firestore";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeFirestore } from "./support/fake-firestore";

// Point the app's Firestore at an in-memory fake we can count and break.
const h = vi.hoisted(() => ({ fs: null as unknown, scans: 0, broken: false }));
vi.mock("@/lib/firebase/admin", () => ({
  hasFirebaseAdmin: () => true,
  adminDb: () => h.fs,
  serverSecret: () => "test-secret",
}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));

function counted() {
  const fake = fakeFirestore();
  const col = fake.collection.bind(fake);
  (fake as unknown as { collection: typeof col }).collection = (name: string) => {
    const c = col(name);
    const get = c.get.bind(c);
    c.get = async () => {
      if (h.broken) throw Object.assign(new Error("8 RESOURCE_EXHAUSTED: Quota exceeded."), { code: 8 });
      h.scans++;
      return get();
    };
    return c;
  };
  return fake;
}

describe("withState on Firestore", () => {
  beforeEach(() => {
    vi.resetModules();
    h.fs = counted();
    h.scans = 0;
    h.broken = false;
    (globalThis as { __fsDownUntil?: number; __fsCache?: unknown }).__fsDownUntil = undefined;
    (globalThis as { __fsCache?: unknown }).__fsCache = undefined;
  });

  it("reads every collection once, then serves unchanged state from this instance's copy", async () => {
    const { withState } = await import("@/lib/state");
    await withState(async () => undefined); // first request seeds and loads
    const afterFirst = h.scans;
    expect(afterFirst).toBeGreaterThan(5);
    for (let i = 0; i < 5; i++) await withState(async ({ db }) => db.hostels.length);
    expect(h.scans).toBe(afterFirst); // no full scans while nothing changed
  });

  it("sees a write from this instance without rescanning", async () => {
    const { withState } = await import("@/lib/state");
    await withState(async () => undefined);
    await withState(async ({ db }) => void (db.topup_orders[0].qty = 4));
    const scans = h.scans;
    const qty = await withState(async ({ db }) => db.topup_orders[0].qty);
    expect(qty).toBe(4);
    expect(h.scans).toBe(scans);
  });

  it("reloads when another instance has written", async () => {
    const { withState } = await import("@/lib/state");
    await withState(async () => undefined);
    const fs = h.fs as Firestore;
    await fs.collection("live").doc("ping").set({ at: "someone-else" });
    const scans = h.scans;
    await withState(async () => undefined);
    expect(h.scans).toBeGreaterThan(scans);
  });

  it("keeps working from memory when the daily quota is used up", async () => {
    h.broken = true;
    const { withState, storeMode } = await import("@/lib/state");
    const n = await withState(async ({ db, mode }) => ({ mode, hostels: db.hostels.length }));
    expect(n.mode).toBe("memory");
    expect(n.hostels).toBeGreaterThan(0);
    expect(storeMode()).toBe("memory");
  });
});
