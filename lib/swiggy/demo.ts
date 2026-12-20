import { addMinutes, fmtTime, now } from "@/lib/time";
import type { SwiggyAdapter } from "./adapter";
import { SwiggyError } from "./errors";
import {
  ORDER_CAP,
  type Address,
  type Cart,
  type CartItemInput,
  type Coupon,
  type MenuItem,
  type Order,
  type OrderStatus,
  type Restaurant,
} from "./types";

/* ----------------------------------------------------------------------------
 * Deterministic mock of the Swiggy Food MCP server: ~8 Noida (Sector 62) kitchens,
 * real-looking menus in ₹, COD/online coupons, a clock-driven order lifecycle, and the
 * same hard rules as live (₹1000 cap, one restaurant per cart, minimum order).
 * -------------------------------------------------------------------------- */

type Seed = Omit<Restaurant, "cuisines" | "tags"> & { cuisines: string[]; tags: string[] };

export const DEMO_RESTAURANTS: Seed[] = [
  { id: "rst_101", name: "Lassi Junction", cuisines: ["Beverages", "Shakes"], availabilityStatus: "OPEN", deliveryTimeMins: 20, minOrder: 99, tags: ["veg", "shakes"] },
  { id: "rst_102", name: "Eggstation", cuisines: ["Egg", "North Indian"], availabilityStatus: "OPEN", deliveryTimeMins: 25, minOrder: 99, tags: ["nonveg", "egg"] },
  { id: "rst_103", name: "Punjabi Tandoor House", cuisines: ["North Indian", "Tandoor"], availabilityStatus: "OPEN", deliveryTimeMins: 30, minOrder: 149, tags: ["veg", "nonveg"] },
  { id: "rst_104", name: "Shree Jain Bhojnalaya", cuisines: ["Jain", "Thali"], availabilityStatus: "OPEN", deliveryTimeMins: 35, minOrder: 149, tags: ["veg", "jain"] },
  { id: "rst_105", name: "Sector 62 Biryani Co.", cuisines: ["Biryani", "Mughlai"], availabilityStatus: "OPEN", deliveryTimeMins: 35, minOrder: 199, tags: ["veg", "nonveg"] },
  { id: "rst_106", name: "Morning Poha & Co.", cuisines: ["Breakfast", "Snacks"], availabilityStatus: "OPEN", deliveryTimeMins: 20, minOrder: 99, tags: ["veg", "breakfast"] },
  { id: "rst_107", name: "Healthy Bowl Kitchen", cuisines: ["Salads", "Healthy"], availabilityStatus: "OPEN", deliveryTimeMins: 25, minOrder: 99, tags: ["veg", "healthy"] },
  { id: "rst_108", name: "Wok Express", cuisines: ["Chinese"], availabilityStatus: "CLOSED", deliveryTimeMins: 30, minOrder: 149, tags: ["veg", "nonveg"] },
];

type M = [id: string, name: string, price: number, isVeg: boolean, category: string, description?: string, tags?: string[]];

const MENUS: Record<string, M[]> = {
  rst_101: [
    ["mi_101_1", "Sweet Lassi", 40, true, "Lassi", "Thick Punjabi lassi, 300 ml"],
    ["mi_101_2", "Salted Lassi", 35, true, "Lassi", "Chilled, roasted jeera"],
    ["mi_101_3", "Mango Shake", 60, true, "Shakes", "Alphonso pulp, full-cream milk"],
    ["mi_101_4", "Banana Protein Shake", 65, true, "Shakes", "Banana, milk, oats", ["protein"]],
    ["mi_101_5", "Cold Coffee", 55, true, "Shakes", "Classic frappe"],
    ["mi_101_6", "Masala Chaas", 30, true, "Lassi", "Spiced buttermilk"],
    ["mi_101_7", "Peanut Butter Shake", 70, true, "Shakes", "Peanut butter, banana, milk", ["protein"]],
  ],
  rst_102: [
    ["mi_102_1", "Egg Curry (2 eggs)", 45, false, "Egg Mains", "Home-style onion-tomato gravy", ["protein"]],
    ["mi_102_2", "Boiled Eggs (2)", 30, false, "Sides", "With salt & pepper", ["protein"]],
    ["mi_102_3", "Egg Bhurji", 50, false, "Egg Mains", "Spicy scrambled eggs", ["protein"]],
    ["mi_102_4", "Masala Omelette", 45, false, "Egg Mains", "2-egg omelette, onion, chilli", ["protein"]],
    ["mi_102_5", "Chicken Tikka (Half)", 140, false, "Starters", "6 pcs, mint chutney", ["protein"]],
    ["mi_102_6", "Egg Roll", 60, false, "Rolls", "Paratha roll, onions"],
  ],
  rst_103: [
    ["mi_103_1", "Paneer Tikka (Mini)", 60, true, "Starters", "4 pcs, tandoor-grilled cottage cheese", ["protein"]],
    ["mi_103_2", "Malai Soya Chaap", 70, true, "Starters", "Creamy tandoori soya", ["protein"]],
    ["mi_103_3", "Dal Makhani", 120, true, "Mains", "Slow-cooked black lentils"],
    ["mi_103_4", "Paneer Butter Masala", 190, true, "Mains", "Rich tomato-cashew gravy"],
    ["mi_103_5", "Butter Naan", 35, true, "Breads", ""],
    ["mi_103_6", "Tandoori Chicken (Half)", 180, false, "Starters", "4 pcs", ["protein"]],
    ["mi_103_7", "Veg Thali", 150, true, "Thali", "Dal, paneer sabzi, rice, 2 roti"],
    ["mi_103_8", "Chicken Curry Thali", 180, false, "Thali", "Chicken curry, dal, rice, 2 roti"],
  ],
  rst_104: [
    ["mi_104_1", "Jain Thali", 140, true, "Thali", "No onion, no garlic, no root vegetables", ["jain"]],
    ["mi_104_2", "Jain Pav Bhaji", 110, true, "Mains", "Raw-banana bhaji, no onion-garlic", ["jain"]],
    ["mi_104_3", "Jain Paneer Sabzi", 130, true, "Mains", "Tomato gravy, no onion-garlic", ["jain"]],
    ["mi_104_4", "Jain Dal Rice", 100, true, "Mains", "", ["jain"]],
    ["mi_104_5", "Jain Poha", 50, true, "Breakfast", "No onion, no potato", ["jain"]],
  ],
  rst_105: [
    ["mi_105_1", "Chicken Dum Biryani", 199, false, "Biryani", "Serves 1, with raita"],
    ["mi_105_2", "Veg Dum Biryani", 159, true, "Biryani", "Serves 1, with raita"],
    ["mi_105_3", "Egg Biryani", 169, false, "Biryani", "2 eggs"],
    ["mi_105_4", "Boondi Raita", 30, true, "Sides", ""],
    ["mi_105_5", "Paneer Biryani", 179, true, "Biryani", ""],
  ],
  rst_106: [
    ["mi_106_1", "Indori Poha", 40, true, "Breakfast", "With sev and pomegranate"],
    ["mi_106_2", "Rava Upma", 45, true, "Breakfast", ""],
    ["mi_106_3", "Aloo Paratha with Curd", 55, true, "Breakfast", ""],
    ["mi_106_4", "Idli (2) with Sambar", 40, true, "Breakfast", ""],
    ["mi_106_5", "Masala Chai", 15, true, "Beverages", ""],
    ["mi_106_6", "Bread Omelette", 45, false, "Breakfast", ""],
    ["mi_106_7", "Veg Sandwich", 50, true, "Snacks", ""],
  ],
  rst_107: [
    ["mi_107_1", "Curd Bowl", 35, true, "Bowls", "Fresh dahi, 200 g", ["protein"]],
    ["mi_107_2", "Sprouts Salad", 50, true, "Salads", "Moong sprouts, lemon", ["protein"]],
    ["mi_107_3", "Fruit Bowl", 60, true, "Bowls", "Seasonal fruit"],
    ["mi_107_4", "Hung Curd Dip & Veggies", 55, true, "Salads", ""],
    ["mi_107_5", "Peanut Chaat", 40, true, "Salads", "Boiled peanuts, onion, lemon"],
    ["mi_107_6", "Paneer Salad", 70, true, "Salads", "Paneer cubes, greens", ["protein"]],
  ],
  rst_108: [
    ["mi_108_1", "Veg Hakka Noodles", 120, true, "Noodles", ""],
    ["mi_108_2", "Chilli Paneer", 150, true, "Starters", ""],
    ["mi_108_3", "Chicken Manchurian", 160, false, "Starters", ""],
  ],
};

export const DEMO_MENU: MenuItem[] = Object.entries(MENUS).flatMap(([restaurantId, items]) =>
  items.map(([id, name, price, isVeg, category, description = "", tags = []]) => ({
    id,
    restaurantId,
    name,
    description,
    price,
    isVeg,
    category,
    tags,
  })),
);

const COUPONS: Coupon[] = [
  { id: "CAMPUS50", description: "₹50 off on orders above ₹499", discount: 50, minOrder: 499, paymentMethods: ["Cash", "Online"] },
  { id: "BULK30", description: "₹30 off on orders above ₹299", discount: 30, minOrder: 299, paymentMethods: ["Cash", "Online"] },
  { id: "UPI75", description: "₹75 off, pay via UPI", discount: 75, minOrder: 399, paymentMethods: ["Online"] },
  { id: "CARD100", description: "₹100 off with select cards", discount: 100, minOrder: 699, paymentMethods: ["Online"] },
];

/** Lifecycle offsets from placement (minutes). Placed 7:00 → picked up 7:30 → delivered 7:50. */
const LIFECYCLE: [OrderStatus, number][] = [
  ["PLACED", 0],
  ["ACCEPTED", 2],
  ["PREPARING", 5],
  ["PICKED_UP", 30],
  ["DELIVERED", 50],
];

const GST = 0.05;
const PLATFORM_FEE = 5;
const PACKAGING = 10;

type Fault = "placeOrder:5xx-after-commit" | "placeOrder:5xx-before-commit" | "placeOrder:timeout-after-commit";

type DemoState = {
  cart: { restaurantId: string | null; restaurantName: string | null; items: Map<string, number>; coupon: Coupon | null };
  addresses: Address[];
  orders: (Order & { placedAtMs: number })[];
  seq: number;
  faults: Fault[];
  closed: Set<string>;
};

const g = globalThis as unknown as { __campusDemoSwiggy?: DemoState };

export type DemoPersisted = {
  orders: (Order & { placedAtMs: number })[];
  seq: number;
  addresses: Address[];
  closed: string[];
};

function freshState(): DemoState {
  return {
    cart: { restaurantId: null, restaurantName: null, items: new Map(), coupon: null },
    addresses: [
      { id: "addr_hostel_b_mess", label: "Hostel B mess door", line: "Hostel B, JIIT Sector 62, Noida" },
    ],
    orders: [],
    seq: 1000,
    faults: [],
    closed: new Set(DEMO_RESTAURANTS.filter((r) => r.availabilityStatus !== "OPEN").map((r) => r.id)),
  };
}

export class DemoSwiggyAdapter implements SwiggyAdapter {
  readonly mode = "demo" as const;
  private s: DemoState;

  constructor(opts: { isolated?: boolean } = {}) {
    this.s = opts.isolated ? freshState() : (g.__campusDemoSwiggy ??= freshState());
  }

  /* ---- test / demo hooks ---- */
  injectFault(f: Fault) {
    this.s.faults.push(f);
  }
  setRestaurantOpen(id: string, open: boolean) {
    if (open) this.s.closed.delete(id);
    else this.s.closed.add(id);
  }
  reset() {
    Object.assign(this.s, freshState());
  }
  /** Serialisable order book, so Supabase mode can share it across serverless instances. */
  exportState(): DemoPersisted {
    return { orders: this.s.orders, seq: this.s.seq, addresses: this.s.addresses, closed: [...this.s.closed] };
  }
  importState(p: DemoPersisted | null) {
    const f = freshState();
    this.s.orders = p?.orders ?? f.orders;
    this.s.seq = p?.seq ?? f.seq;
    this.s.addresses = p?.addresses ?? f.addresses;
    this.s.closed = new Set(p?.closed ?? [...f.closed]);
    this.s.cart = f.cart;
  }

  private restaurant(id: string) {
    const r = DEMO_RESTAURANTS.find((x) => x.id === id);
    if (!r) throw new SwiggyError(`Restaurant ${id} not found`, "not_found", 404);
    return { ...r, availabilityStatus: this.s.closed.has(id) ? "CLOSED" : "OPEN" };
  }

  async searchRestaurants({ query }: { addressId: string; query?: string }) {
    const q = query?.toLowerCase().trim();
    return DEMO_RESTAURANTS.map((r) => this.restaurant(r.id)).filter(
      (r) =>
        !q ||
        r.name.toLowerCase().includes(q) ||
        r.cuisines.some((c) => c.toLowerCase().includes(q)) ||
        r.tags.includes(q) ||
        DEMO_MENU.some((m) => m.restaurantId === r.id && m.name.toLowerCase().includes(q)),
    );
  }

  async getMenu({ restaurantId }: { addressId: string; restaurantId: string }) {
    this.restaurant(restaurantId);
    return DEMO_MENU.filter((m) => m.restaurantId === restaurantId);
  }

  async searchMenu({ query }: { addressId: string; query: string }) {
    const q = query.toLowerCase();
    return DEMO_MENU.filter(
      (m) => !this.s.closed.has(m.restaurantId) && (m.name.toLowerCase().includes(q) || m.description.toLowerCase().includes(q)),
    );
  }

  private quote(): Cart {
    const c = this.s.cart;
    const items = [...c.items].map(([id, quantity]) => {
      const m = DEMO_MENU.find((x) => x.id === id)!;
      return { menu_item_id: id, name: m.name, price: m.price, quantity };
    });
    const item_total = items.reduce((a, i) => a + i.price * i.quantity, 0);
    const discount = c.coupon && item_total >= c.coupon.minOrder ? c.coupon.discount : 0;
    const taxes = Math.round((item_total - discount) * GST);
    const fees = items.length ? PLATFORM_FEE + PACKAGING : 0;
    return {
      restaurantId: c.restaurantId,
      restaurantName: c.restaurantName,
      items,
      item_total,
      taxes,
      fees,
      discount,
      to_pay: items.length ? item_total - discount + taxes + fees : 0,
      couponCode: discount ? c.coupon!.id : null,
    };
  }

  async updateCart({ restaurantId, restaurantName, cartItems }: { addressId: string; restaurantId: string; restaurantName: string; cartItems: CartItemInput[] }) {
    const r = this.restaurant(restaurantId);
    if (r.availabilityStatus !== "OPEN") throw new SwiggyError(`${r.name} is currently closed`, "restaurant_closed", 409);
    const c = this.s.cart;
    if (c.restaurantId && c.restaurantId !== restaurantId && c.items.size > 0) {
      throw new SwiggyError("Cart has items from another restaurant. Flush the cart first.", "cart_conflict", 409);
    }
    c.restaurantId = restaurantId;
    c.restaurantName = restaurantName;
    for (const { menu_item_id, quantity } of cartItems) {
      const m = DEMO_MENU.find((x) => x.id === menu_item_id && x.restaurantId === restaurantId);
      if (!m) throw new SwiggyError(`Menu item ${menu_item_id} not found at ${r.name}`, "not_found", 404);
      c.items.set(menu_item_id, quantity);
    }
    return this.quote();
  }

  async getCart() {
    return this.quote();
  }

  async flushCart() {
    this.s.cart = { restaurantId: null, restaurantName: null, items: new Map(), coupon: null };
  }

  async fetchCoupons({ restaurantId }: { restaurantId: string; addressId: string }) {
    this.restaurant(restaurantId);
    return COUPONS;
  }

  async applyCoupon({ couponCode }: { restaurantId: string; addressId: string; couponCode: string }) {
    const cp = COUPONS.find((c) => c.id === couponCode);
    if (!cp) throw new SwiggyError(`Coupon ${couponCode} not found`, "coupon_invalid", 400);
    if (this.quote().item_total < cp.minOrder) throw new SwiggyError(`Coupon ${couponCode} needs ₹${cp.minOrder} minimum`, "coupon_invalid", 400);
    this.s.cart.coupon = cp;
    return this.quote();
  }

  async getAddresses() {
    return [...this.s.addresses];
  }

  async createAddress({ label, line }: { label: string; line: string }) {
    const a = { id: `addr_${label.toLowerCase().replace(/[^a-z0-9]+/g, "_")}_${this.s.addresses.length}`, label, line };
    this.s.addresses.push(a);
    return a;
  }

  private status(o: { placedAtMs: number }): { orderStatus: OrderStatus; etaText: string } {
    const mins = (now().getTime() - o.placedAtMs) / 60_000;
    let st: OrderStatus = "PLACED";
    for (const [s, at] of LIFECYCLE) if (mins >= at) st = s;
    const eta = addMinutes(new Date(o.placedAtMs), 50);
    return { orderStatus: st, etaText: st === "DELIVERED" ? `Delivered ${fmtTime(eta)}` : `Arriving ${fmtTime(eta)}` };
  }

  async placeOrder({ addressId, paymentMethod }: { addressId: string; paymentMethod: "Cash" }) {
    if (paymentMethod !== "Cash") throw new SwiggyError("Only Cash on delivery is enabled", "unknown", 400);
    const cart = this.quote();
    if (!cart.restaurantId || cart.items.length === 0) throw new SwiggyError("Cart is empty", "unknown", 400);
    const r = this.restaurant(cart.restaurantId);
    if (r.availabilityStatus !== "OPEN") throw new SwiggyError(`${r.name} is currently closed`, "restaurant_closed", 409);
    if (cart.to_pay > ORDER_CAP) throw new SwiggyError(`Order value ₹${cart.to_pay} exceeds ₹${ORDER_CAP} limit`, "cap_exceeded", 400);
    if (cart.item_total < r.minOrder) throw new SwiggyError(`Minimum order is ₹${r.minOrder}`, "min_order", 400);
    if (!this.s.addresses.some((a) => a.id === addressId)) throw new SwiggyError("Address not found", "not_found", 404);

    const fault = this.s.faults.shift();
    if (fault === "placeOrder:5xx-before-commit") throw new SwiggyError("Upstream error 503", "upstream", 503);

    const placedAtMs = now().getTime();
    const order = {
      orderId: `SWG${++this.s.seq}`,
      restaurantId: cart.restaurantId,
      restaurantName: r.name,
      addressId,
      to_pay: cart.to_pay,
      placedAt: new Date(placedAtMs).toISOString(),
      placedAtMs,
      ...this.status({ placedAtMs }),
    };
    this.s.orders.push(order);
    await this.flushCart();

    if (fault === "placeOrder:5xx-after-commit") throw new SwiggyError("Upstream error 502", "upstream", 502);
    if (fault === "placeOrder:timeout-after-commit") throw new SwiggyError("Request timed out", "timeout", 504);
    return strip(order);
  }

  async trackOrder({ orderId }: { orderId: string }) {
    const o = this.s.orders.find((x) => x.orderId === orderId);
    if (!o) throw new SwiggyError(`Order ${orderId} not found`, "not_found", 404);
    return strip({ ...o, ...this.status(o) });
  }

  async getOrders() {
    return this.s.orders.map((o) => strip({ ...o, ...this.status(o) }));
  }
}

function strip(o: Order & { placedAtMs: number }): Order {
  const { placedAtMs: _drop, ...rest } = o;
  void _drop;
  return rest;
}
