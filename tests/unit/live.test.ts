import { randomBytes } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import { SwiggyError } from "@/lib/swiggy/errors";
import { LiveSwiggyAdapter } from "@/lib/swiggy/live";
import { mapAddresses, mapCart, mapCoupons, mapMenu, mapOrders, mapPlaced, mapRestaurants, mapStatus, mapTracking } from "@/lib/swiggy/live-map";
import { seal, unseal } from "@/lib/swiggy/token-store";

// Fixtures follow the documented Swiggy Food MCP response schemas (structuredContent.data).

describe("live mappers", () => {
  it("maps search_restaurants and keeps availabilityStatus", () => {
    const r = mapRestaurants({ restaurants: [{ id: "123", name: "Biryani Blues", availabilityStatus: "OPEN", cuisines: ["Biryani"] }, { id: "9", name: "Late Kitchen", availabilityStatus: "closed" }, { name: "no id" }] });
    expect(r.map((x) => [x.id, x.availabilityStatus])).toEqual([
      ["123", "OPEN"],
      ["9", "CLOSED"],
    ]);
  });

  it("maps flat and nested menus, drops out-of-stock and unpriced items, converts paise", () => {
    const { items, hasMore } = mapMenu(
      {
        hasMore: true,
        categories: [
          { name: "Mains", items: [{ id: "m1", name: "Paneer Tikka", price: 179, isVeg: true }, { id: "m2", name: "Sold out", price: 99, inStock: false }] },
          { name: "Drinks", subcategories: [{ name: "Lassi", items: [{ id: "d1", name: "Sweet Lassi", finalPrice: 6900, is_veg: 1 }, { id: "d2", name: "No price" }] }] },
        ],
      },
      "rst_1",
    );
    expect(items.map((i) => [i.id, i.price, i.isVeg, i.category])).toEqual([
      ["m1", 179, true, "Mains"],
      ["d1", 69, true, "Lassi"],
    ]);
    expect(hasMore).toBe(true);
  });

  it("reads get_food_cart from data.data and trusts to_pay; zero-discount coupon isn't applied", () => {
    const c = mapCart({
      data: {
        cart_id: "c1",
        restaurant: { id: "rst_1", name: "Eggstation" },
        items: [{ menu_item_id: "m1", name: "Egg Curry", quantity: 2, final_price: 240 }],
        pricing: { item_total: 240, delivery_charge: 30, taxes_and_charges: 18, to_pay: 279 },
        offers: { coupon_applied: "CAMPUS50", coupon_discount: 0 },
      },
    });
    expect(c).toMatchObject({ restaurantId: "rst_1", to_pay: 279, item_total: 240, couponCode: null, discount: 0 });
    expect(c.items[0]).toEqual({ menu_item_id: "m1", name: "Egg Curry", price: 120, quantity: 2 });
    expect(mapCart({ pricing: { to_pay: 250 }, offers: { coupon_applied: "X", coupon_discount: 40 } })).toMatchObject({ couponCode: "X", discount: 40 });
  });

  it("maps coupon sections, keeps only applicable ones, all Cash", () => {
    const cs = mapCoupons({ coupon_sections: [{ coupons: [{ id: "CAMPUS50", description: "₹50 off", applicable: true }, { id: "NOPE", applicable: false }] }] });
    expect(cs).toEqual([{ id: "CAMPUS50", description: "₹50 off", discount: 0, minOrder: 0, paymentMethods: ["Cash"] }]);
  });

  it("maps addresses and the default id", () => {
    const a = mapAddresses({ addresses: [{ id: "a1", addressLine: "Hostel B", addressCategory: "OTHER" }], resolution: { defaultAddressId: "a1" } });
    expect(a).toEqual({ addresses: [{ id: "a1", label: "OTHER", line: "Hostel B" }], defaultId: "a1" });
  });

  it("maps statuses conservatively", () => {
    expect(["CONFIRMED", "Food is being prepared", "OUT_FOR_DELIVERY", "Delivered", "CANCELLED", "weird"].map(mapStatus)).toEqual(["ACCEPTED", "PREPARING", "PICKED_UP", "DELIVERED", "CANCELLED", "PLACED"]);
  });

  it("maps place_food_order, get_food_orders and track_food_order", () => {
    const at = new Date("2026-12-20T13:30:00Z");
    const o = mapPlaced({ orderId: "SW1", status: "CONFIRMED", totalAmount: 279, estimatedDelivery: "35 mins" }, { addressId: "a1", restaurantId: "rst_1", restaurantName: "Eggstation", to_pay: 279, at });
    expect(o).toMatchObject({ orderId: "SW1", orderStatus: "ACCEPTED", to_pay: 279, etaText: "35 mins", placedAt: at.toISOString() });
    expect(() => mapPlaced({}, { addressId: "a1", restaurantId: "", restaurantName: "", to_pay: 0, at })).toThrow(/orderId/);
    const list = mapOrders({ orders: [{ orderId: "SW1", restaurantId: "rst_1", restaurantName: "Eggstation", orderTotal: 279, orderStatus: "DELIVERED", orderedTime: "2026-12-20T13:30:00Z" }] }, "a1");
    expect(list[0]).toMatchObject({ orderId: "SW1", to_pay: 279, orderStatus: "DELIVERED", placedAt: at.toISOString() });
    expect(mapTracking({ orders: [{ orderStatus: "PICKED_UP", etaText: "10 mins" }] })).toEqual({ orderStatus: "PICKED_UP", etaText: "10 mins" });
  });
});

describe("token encryption", () => {
  it("round-trips and rejects tampering or a wrong key", () => {
    const key = randomBytes(32);
    const sealed = seal({ tokens: { access_token: "secret-abc" } }, key);
    expect(sealed).not.toContain("secret-abc");
    expect(unseal<{ tokens: { access_token: string } }>(sealed, key).tokens.access_token).toBe("secret-abc");
    const parts = sealed.split(".");
    parts[3] = parts[3].slice(0, -2) + (parts[3].endsWith("A") ? "BB" : "AA");
    expect(() => unseal(parts.join("."), key)).toThrow();
    expect(() => unseal(sealed, randomBytes(32))).toThrow();
  });
});

describe("live adapter order guards", () => {
  const prev = process.env.SWIGGY_ALLOW_REAL_ORDERS;
  afterEach(() => {
    if (prev === undefined) delete process.env.SWIGGY_ALLOW_REAL_ORDERS;
    else process.env.SWIGGY_ALLOW_REAL_ORDERS = prev;
  });

  function withFakeMcp(responses: Record<string, unknown>) {
    const a = new LiveSwiggyAdapter();
    const calls: string[] = [];
    (a as unknown as { mcp: unknown }).mcp = {
      call: async (name: string) => {
        calls.push(name);
        return responses[name];
      },
      close: async () => undefined,
    };
    return { a, calls };
  }

  it("refuses to place a real order unless SWIGGY_ALLOW_REAL_ORDERS=yes, without calling Swiggy", async () => {
    delete process.env.SWIGGY_ALLOW_REAL_ORDERS;
    const { a, calls } = withFakeMcp({});
    await expect(a.placeOrder({ addressId: "a1", paymentMethod: "Cash" })).rejects.toMatchObject({ kind: "disabled" });
    expect(calls).toEqual([]);
  });

  it("re-reads the cart and refuses over the ₹1,000 cap even when allowed", async () => {
    process.env.SWIGGY_ALLOW_REAL_ORDERS = "yes";
    const { a, calls } = withFakeMcp({ get_food_cart: { data: { items: [{ menu_item_id: "m1", quantity: 9, final_price: 1080 }], pricing: { to_pay: 1131 } } } });
    const err = await a.placeOrder({ addressId: "a1", paymentMethod: "Cash" }).catch((e) => e);
    expect(err).toBeInstanceOf(SwiggyError);
    expect(err.kind).toBe("cap_exceeded");
    expect(calls).toEqual(["get_food_cart"]);
  });

  it("places with paymentMethod Cash after the cart check", async () => {
    process.env.SWIGGY_ALLOW_REAL_ORDERS = "yes";
    const sent: Record<string, unknown>[] = [];
    const a = new LiveSwiggyAdapter();
    (a as unknown as { mcp: unknown }).mcp = {
      call: async (name: string, args: Record<string, unknown>) => {
        sent.push({ name, ...args });
        if (name === "get_food_cart") return { data: { restaurant: { id: "rst_1", name: "Eggstation" }, items: [{ menu_item_id: "m1", quantity: 2, final_price: 240 }], pricing: { to_pay: 279 } } };
        return { orderId: "SW9", status: "CONFIRMED", totalAmount: 279 };
      },
      close: async () => undefined,
    };
    const o = await a.placeOrder({ addressId: "a1", paymentMethod: "Cash" });
    expect(o).toMatchObject({ orderId: "SW9", restaurantId: "rst_1", to_pay: 279 });
    expect(sent.map((s) => s.name)).toEqual(["get_food_cart", "place_food_order"]);
    expect(sent[1]).toMatchObject({ addressId: "a1", paymentMethod: "Cash" });
  });

  it("matches a drop point against saved addresses instead of creating one", async () => {
    const { a } = withFakeMcp({ get_addresses: { addresses: [{ id: "a7", addressLine: "Lab Block Gate, Sector 62", addressCategory: "OTHER" }] } });
    await expect(a.createAddress({ label: "Lab block gate", line: "" })).resolves.toMatchObject({ id: "a7" });
    await expect(a.createAddress({ label: "Hostel Z", line: "" })).rejects.toMatchObject({ kind: "not_found" });
  });
});
