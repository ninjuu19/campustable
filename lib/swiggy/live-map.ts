import type { Address, Cart, Coupon, MenuItem, Order, OrderStatus, Restaurant } from "./types";

/**
 * Pure mappers from Swiggy Food MCP `structuredContent.data` to our types, written
 * against the documented response schemas (mcp.swiggy.com/builders/docs/reference/food).
 * Field names vary slightly between tools (camelCase vs snake_case, nested `data.data`),
 * so every read is tolerant and nothing here invents IDs or prices: an item without an
 * id or a numeric price is dropped rather than guessed.
 */

type J = Record<string, unknown>;
const obj = (v: unknown): J => (v && typeof v === "object" && !Array.isArray(v) ? (v as J) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (...vs: unknown[]): string | undefined => {
  for (const v of vs) if ((typeof v === "string" && v.trim()) || typeof v === "number") return String(v);
  return undefined;
};
const num = (...vs: unknown[]): number | undefined => {
  for (const v of vs) {
    const n = typeof v === "string" ? Number(v.replace(/[₹,\s]/g, "")) : v;
    if (typeof n === "number" && Number.isFinite(n)) return n;
  }
  return undefined;
};

/** Some cart responses nest the payload one level deeper (`data.data`). */
export function unwrap(data: unknown): J {
  const d = obj(data);
  const inner = obj(d.data);
  return Object.keys(inner).length && (inner.items || inner.pricing || inner.restaurants || inner.orders || inner.categories) ? inner : d;
}

export function mapRestaurants(data: unknown): Restaurant[] {
  return arr(unwrap(data).restaurants).flatMap((r) => {
    const o = obj(r);
    const id = str(o.id, o.restaurantId);
    const name = str(o.name, o.restaurantName);
    if (!id || !name) return [];
    const cuisines = arr(o.cuisines).map(String);
    const mins = num(o.deliveryTimeMins, o.deliveryTime, obj(o.sla).deliveryTime, o.etaMins);
    return [
      {
        id,
        name,
        cuisines,
        availabilityStatus: str(o.availabilityStatus, o.availability)?.toUpperCase() ?? "UNKNOWN",
        deliveryTimeMins: mins,
        minOrder: num(o.minOrder, o.minOrderValue) ?? 0,
        tags: [o.isPureVeg || o.veg ? "veg" : "", str(o.areaName, o.locality) ?? ""].filter(Boolean),
      },
    ];
  });
}

function mapItem(raw: unknown, restaurantId: string, category: string): MenuItem | null {
  const o = obj(raw);
  const id = str(o.id, o.menu_item_id, o.itemId);
  const name = str(o.name);
  // Swiggy menus may report paise (finalPrice 24900) or rupees; > 5000 for one dish means paise.
  let price = num(o.price, o.finalPrice, o.final_price, o.defaultPrice);
  if (!id || !name || price === undefined) return null;
  if (price > 5000) price = Math.round(price / 100);
  if (o.inStock === false || o.in_stock === false) return null;
  const isVeg = o.isVeg ?? o.is_veg ?? o.veg;
  return {
    id,
    restaurantId,
    name,
    description: str(o.description) ?? "",
    price,
    isVeg: isVeg === true || isVeg === 1 || isVeg === "VEG",
    category,
    tags: arr(o.tags).map(String),
  };
}

/** Menu categories are flat (`items`) or nested (`subcategories[].items`). */
export function mapMenu(data: unknown, restaurantId: string): { items: MenuItem[]; hasMore: boolean } {
  const d = unwrap(data);
  const items: MenuItem[] = [];
  for (const c of arr(d.categories)) {
    const co = obj(c);
    const cname = str(co.name, co.title) ?? "Menu";
    for (const it of arr(co.items)) {
      const m = mapItem(it, restaurantId, cname);
      if (m) items.push(m);
    }
    for (const s of arr(co.subcategories)) {
      const so = obj(s);
      for (const it of arr(so.items)) {
        const m = mapItem(it, restaurantId, str(so.name, so.title) ?? cname);
        if (m) items.push(m);
      }
    }
  }
  // search_menu returns a flat list
  for (const it of arr(d.items)) {
    const o = obj(it);
    const m = mapItem(it, str(o.restaurantId, obj(o.restaurant).id) ?? restaurantId, str(o.category) ?? "Search");
    if (m) items.push(m);
  }
  return { items, hasMore: d.hasMore === true };
}

export function mapCart(data: unknown): Cart {
  const d = unwrap(data);
  const p = obj(d.pricing);
  const offers = obj(d.offers);
  const rest = obj(d.restaurant);
  const discount = num(offers.coupon_discount, offers.couponDiscount) ?? 0;
  const item_total = num(p.item_total, p.itemTotal) ?? 0;
  const delivery = num(p.delivery_charge, p.deliveryCharge) ?? 0;
  const taxes = num(p.taxes_and_charges, p.taxesAndCharges, p.taxes) ?? 0;
  return {
    restaurantId: str(rest.id) ?? null,
    restaurantName: str(rest.name) ?? null,
    items: arr(d.items).flatMap((i) => {
      const o = obj(i);
      const id = str(o.menu_item_id, o.id);
      if (!id) return [];
      const quantity = num(o.quantity) ?? 1;
      const total = num(o.final_price, o.total, o.subtotal) ?? 0;
      return [{ menu_item_id: id, name: str(o.name) ?? id, price: quantity ? Math.round(total / quantity) : total, quantity }];
    }),
    item_total,
    taxes,
    fees: delivery,
    // only a coupon with a real discount counts as applied (Swiggy guidance)
    discount: discount > 0 ? discount : 0,
    // never re-add the parts ourselves: to_pay is authoritative
    to_pay: num(p.to_pay, p.toPay) ?? item_total + delivery + taxes,
    couponCode: discount > 0 ? (str(offers.coupon_applied, offers.couponApplied) ?? null) : null,
  };
}

/** fetch_food_coupons returns only COD-valid coupons; `applicable` says usable now. */
export function mapCoupons(data: unknown): Coupon[] {
  const d = unwrap(data);
  const all = [...arr(d.coupon_sections).flatMap((s) => arr(obj(s).coupons)), ...arr(d.coupons)];
  return all.flatMap((c) => {
    const o = obj(c);
    const id = str(o.id, o.code, o.couponCode);
    if (!id || o.applicable === false) return [];
    return [
      {
        id,
        description: str(o.description, o.title, o.header) ?? id,
        discount: num(o.discount, o.discountAmount, o.maxDiscount) ?? 0,
        minOrder: num(o.minOrder, o.minOrderValue) ?? 0,
        paymentMethods: ["Cash"],
      },
    ];
  });
}

export function mapAddresses(data: unknown): { addresses: Address[]; defaultId?: string } {
  const d = unwrap(data);
  const addresses = arr(d.addresses).flatMap((a) => {
    const o = obj(a);
    const id = str(o.id, o.addressId);
    if (!id) return [];
    return [{ id, label: str(o.addressTag, o.addressCategory, o.label) ?? "Address", line: str(o.addressLine, o.fullAddress, o.line) ?? "" }];
  });
  return { addresses, defaultId: str(obj(d.resolution).defaultAddressId) };
}

export function mapStatus(raw: string | undefined): OrderStatus {
  const s = (raw ?? "").toUpperCase();
  if (/CANCEL|REJECT|FAIL/.test(s)) return "CANCELLED";
  if (/DELIVERED|COMPLETE/.test(s)) return "DELIVERED";
  if (/PICKED|OUT_FOR|OUT FOR|ON_THE_WAY|ON THE WAY|DISPATCH|ARRIV/.test(s)) return "PICKED_UP";
  if (/PREPAR|COOK|FOOD_READY|READY/.test(s)) return "PREPARING";
  if (/ACCEPT|CONFIRM|ASSIGN/.test(s)) return "ACCEPTED";
  return "PLACED";
}

export function mapPlaced(data: unknown, ctx: { addressId: string; restaurantId: string; restaurantName: string; to_pay: number; at: Date }): Order {
  const d = unwrap(data);
  const orderId = str(d.orderId, d.order_id);
  if (!orderId) throw new Error("place_food_order returned no orderId");
  return {
    orderId,
    restaurantId: str(obj(d.restaurant).id, d.restaurantId) ?? ctx.restaurantId,
    restaurantName: str(obj(d.restaurant).name, d.restaurantName) ?? ctx.restaurantName,
    addressId: ctx.addressId,
    to_pay: num(d.totalAmount, d.orderTotal) ?? ctx.to_pay,
    orderStatus: mapStatus(str(d.status)),
    etaText: str(d.estimatedDelivery, d.etaText) ?? "",
    placedAt: ctx.at.toISOString(),
  };
}

export function mapOrders(data: unknown, addressId: string): Order[] {
  return arr(unwrap(data).orders).flatMap((x) => {
    const o = obj(x);
    const orderId = str(o.orderId, o.order_id);
    if (!orderId) return [];
    const t = str(o.orderedTime, o.orderTime, o.placedAt);
    const placed = t ? new Date(/^\d+$/.test(t) ? Number(t) : t) : new Date(0);
    return [
      {
        orderId,
        restaurantId: str(o.restaurantId) ?? "",
        restaurantName: str(o.restaurantName) ?? "",
        addressId,
        to_pay: num(o.orderTotal, o.totalAmount) ?? 0,
        orderStatus: mapStatus(str(o.orderDeliveryStatus, o.orderStatus)),
        etaText: str(o.etaText) ?? "",
        placedAt: Number.isNaN(placed.getTime()) ? new Date(0).toISOString() : placed.toISOString(),
      },
    ];
  });
}

export function mapTracking(data: unknown, prev?: Partial<Order>): { orderStatus: OrderStatus; etaText: string } {
  const first = obj(arr(unwrap(data).orders)[0] ?? unwrap(data));
  return { orderStatus: mapStatus(str(first.orderStatus, first.status) ?? prev?.orderStatus), etaText: str(first.etaText, first.eta) ?? prev?.etaText ?? "" };
}
