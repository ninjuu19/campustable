import { beforeEach, describe, expect, it } from "vitest";
import { splitEventBudget } from "@/lib/core/eventBudget";
import { assignShelves, generatePickupCode, mulberry32 } from "@/lib/core/pickup";
import { ensureMinOrder, splitOrders, verifyAndResplit, type Line } from "@/lib/core/splitOrders";
import { classifySwiggyError, withRetry } from "@/lib/swiggy/errors";
import { codEligible } from "@/lib/swiggy/adapter";
import { ORDER_CAP } from "@/lib/swiggy/types";

const line = (key: string, price: number, qty = 1): Line => ({ key, menuItemId: `m_${price}`, name: `Item ${price}`, price, qty });

describe("splitOrders (first-fit-decreasing)", () => {
  it("keeps every bin under cap - buffer", () => {
    const rng = mulberry32(7);
    const lines = Array.from({ length: 64 }, (_, i) => line(`l${i}`, 40 + Math.floor(rng() * 31), rng() < 0.1 ? 2 : 1));
    const bins = splitOrders(lines);
    for (const b of bins) expect(b.subtotal).toBeLessThanOrEqual(ORDER_CAP - 60);
    const total = lines.reduce((a, l) => a + l.price * l.qty, 0);
    expect(bins.reduce((a, b) => a + b.subtotal, 0)).toBe(total);
    // FFD is near-optimal: never more than one bin over the lower bound
    expect(bins.length).toBeLessThanOrEqual(Math.ceil(total / 940) + 1);
  });

  it("explodes a single large line into quantity chunks", () => {
    const bins = splitOrders([line("big", 199, 12)]); // ₹2,388
    expect(bins.length).toBe(3);
    expect(bins.flatMap((b) => b.lines).reduce((a, l) => a + l.qty, 0)).toBe(12);
  });

  it("rejects an item that alone exceeds the per-order budget", () => {
    expect(() => splitOrders([line("x", 1200)])).toThrow(/exceeds/);
  });

  it("returns no bins for no lines", () => {
    expect(splitOrders([])).toEqual([]);
  });
});

describe("verifyAndResplit", () => {
  it("re-splits a bin whose real to_pay is over ₹1000", async () => {
    // 5% tax + ₹15 fees: a ₹940 bin costs ₹1002 → must be re-split
    const bins = [{ lines: [line("a", 470), line("b", 470)], subtotal: 940 }];
    const quote = async (b: { subtotal: number }) => Math.round(b.subtotal * 1.05) + 15 + 3;
    const out = await verifyAndResplit(bins, quote);
    expect(out.bins.length).toBe(2);
    for (const tp of out.toPay) expect(tp).toBeLessThanOrEqual(ORDER_CAP);
  });
});

describe("ensureMinOrder", () => {
  it("merges a small remainder into a bin with room", () => {
    const { bins } = ensureMinOrder([{ lines: [line("a", 500)], subtotal: 500 }, { lines: [line("b", 60)], subtotal: 60 }], 99);
    expect(bins.length).toBe(1);
    expect(bins[0].subtotal).toBe(560);
  });

  it("tops up a lone small order with the cheapest item", () => {
    const { bins, fillers } = ensureMinOrder([{ lines: [line("a", 60)], subtotal: 60 }], 99, { menuItemId: "chaas", name: "Chaas", price: 30 });
    expect(bins[0].subtotal).toBeGreaterThanOrEqual(99);
    expect(fillers[0].qty).toBe(2);
  });
});

describe("pickup codes & shelves", () => {
  it("issues unique 4-digit codes and honours a preferred free code", () => {
    const used = new Set<string>();
    expect(generatePickupCode(used, mulberry32(1), "4821")).toBe("4821");
    const codes = Array.from({ length: 500 }, () => generatePickupCode(used, mulberry32(used.size)));
    expect(new Set(codes).size).toBe(500);
    for (const c of codes) expect(c).toMatch(/^\d{4}$/);
    expect(codes).not.toContain("4821");
  });

  it("gives each kitchen its own shelf in a stable order", () => {
    const m = assignShelves(["rst_103", "rst_101", "rst_102", "rst_101"], 3);
    expect([...m]).toEqual([["rst_101", 1], ["rst_102", 2], ["rst_103", 3]]);
  });
});

describe("event budget splitter", () => {
  it("splits ₹40,000 45/20/35 and counts sub-orders per meal", () => {
    const meals = splitEventBudget(40000);
    expect(meals.map((m) => m.budget)).toEqual([18000, 8000, 14000]);
    expect(meals.reduce((a, m) => a + m.budget, 0)).toBe(40000);
    expect(meals[0].subOrders).toBe(2 * Math.ceil(9000 / 940));
  });
  it("rejects shares that don't add to 100%", () => {
    expect(() => splitEventBudget(1000, [{ mealName: "x", share: 0.5, kitchens: 1 }])).toThrow();
  });
});

describe("Swiggy errors", () => {
  it("classifies by status and message", () => {
    expect(classifySwiggyError(new Error("Order value ₹1200 exceeds ₹1000 limit")).kind).toBe("cap_exceeded");
    expect(classifySwiggyError(new Error("Rate limit exceeded")).kind).toBe("rate_limited");
    expect(classifySwiggyError(new Error("boom"), 503).kind).toBe("upstream");
    expect(classifySwiggyError(new Error("Restaurant is currently closed")).kind).toBe("restaurant_closed");
    expect(classifySwiggyError(new Error("x"), 401).kind).toBe("auth");
  });
  it("retries timeouts with backoff, at most 3 times", async () => {
    let n = 0;
    await expect(
      withRetry(async () => {
        n++;
        throw new Error("Request timed out");
      }, { sleep: async () => {} }),
    ).rejects.toThrow();
    expect(n).toBe(3);
  });
  it("drops coupons that need online payment", () => {
    expect(
      codEligible([
        { id: "A", description: "", discount: 1, minOrder: 0, paymentMethods: ["Cash", "Online"] },
        { id: "B", description: "", discount: 1, minOrder: 0, paymentMethods: ["Online"] },
      ]).map((c) => c.id),
    ).toEqual(["A"]);
  });
});

beforeEach(() => {});

import { suggestTopups, validateSuggestions } from "@/lib/core/suggest";
import { DEMO_MENU, DEMO_RESTAURANTS } from "@/lib/swiggy/demo";

describe("mess gap suggester", () => {
  const restaurants = DEMO_RESTAURANTS.map((r) => ({ ...r }));
  it("suggests paneer tikka, egg curry and sweet lassi for rajma-rice-roti", () => {
    const out = suggestTopups({ messItems: ["Rajma", "rice", "roti"], restaurants, menu: DEMO_MENU, diet: "nonveg" });
    expect(out.headline).toBe("Add some protein?");
    expect(out.suggestions.slice(0, 3).map((s) => s.name)).toEqual(["Paneer Tikka (Mini)", "Egg Curry (2 eggs)", "Sweet Lassi"]);
    expect(out.suggestions.length).toBeGreaterThanOrEqual(3);
    expect(out.suggestions.length).toBeLessThanOrEqual(5);
    for (const s of out.suggestions) {
      expect(s.price).toBeGreaterThanOrEqual(30);
      expect(s.price).toBeLessThanOrEqual(70);
    }
  });
  it("never suggests closed kitchens or non-veg for veg students", () => {
    const out = suggestTopups({ messItems: ["Rajma"], restaurants, menu: DEMO_MENU, diet: "veg" });
    expect(out.suggestions.every((s) => s.isVeg && s.restaurantId !== "rst_108")).toBe(true);
  });
  it("drops any suggestion that isn't in the fetched menu", () => {
    const fake = { restaurantId: "rst_103", restaurantName: "x", menuItemId: "mi_fake", name: "Made up", price: 50, isVeg: true, reason: "" };
    const real = suggestTopups({ messItems: ["Rajma"], restaurants, menu: DEMO_MENU, diet: "veg" }).suggestions[0];
    expect(validateSuggestions([fake, real, { ...real, price: 1 }], DEMO_MENU)).toEqual([real]);
  });
});
