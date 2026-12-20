import "server-only";
import type { SwiggyAdapter } from "./adapter";
import { SwiggyError } from "./errors";
import { mapAddresses, mapCart, mapCoupons, mapMenu, mapOrders, mapPlaced, mapRestaurants, mapTracking } from "./live-map";
import { SwiggyMcp } from "./mcp";
import { ORDER_CAP, PAYMENT_METHOD, type Address, type Cart, type CartItemInput, type Coupon, type MenuItem, type Order, type Restaurant } from "./types";

/** Search term for "everything delivering here" lookups. */
export const DEFAULT_SEARCH_QUERY = "meals";

/** Real orders need an explicit opt-in on the server, on top of the in-app confirmation. */
export const realOrdersAllowed = () => process.env.SWIGGY_ALLOW_REAL_ORDERS === "yes";

/**
 * SwiggyAdapter over the real Swiggy Food MCP server. Same contract as the demo adapter,
 * so the splitter, coupon picker, idempotent placement and ≥10 s tracking all run
 * unchanged. Extra guards here: the cart is re-read right before placing (prices and
 * stock change), the ₹1,000 cap is re-checked on Swiggy's own `to_pay`, payment is
 * always Cash, and placement is refused unless SWIGGY_ALLOW_REAL_ORDERS=yes.
 */
export class LiveSwiggyAdapter implements SwiggyAdapter {
  readonly mode = "live" as const;
  private mcp = new SwiggyMcp();
  private lastAddressId: string | null = null;
  private lastRestaurant: { id: string; name: string } | null = null;

  private remember(addressId: string) {
    this.lastAddressId = addressId;
    return addressId;
  }

  async searchRestaurants({ addressId, query }: { addressId: string; query?: string }): Promise<Restaurant[]> {
    // The real Food MCP rejects an empty query ("query is required"), so broad
    // "what's nearby" searches send a generic term.
    const data = await this.mcp.call("search_restaurants", { addressId: this.remember(addressId), query: query?.trim() || DEFAULT_SEARCH_QUERY });
    return mapRestaurants(data);
  }

  async getMenu({ addressId, restaurantId }: { addressId: string; restaurantId: string }): Promise<MenuItem[]> {
    const items: MenuItem[] = [];
    for (let page = 1; page <= 5; page++) {
      const data = await this.mcp.call("get_restaurant_menu", { addressId: this.remember(addressId), restaurantId, page });
      const r = mapMenu(data, restaurantId);
      items.push(...r.items);
      if (!r.hasMore) break;
    }
    return items;
  }

  async searchMenu({ addressId, query }: { addressId: string; query: string }): Promise<MenuItem[]> {
    const data = await this.mcp.call("search_menu", { addressId: this.remember(addressId), query });
    return mapMenu(data, "").items;
  }

  async updateCart(args: { addressId: string; restaurantId: string; restaurantName: string; cartItems: CartItemInput[] }): Promise<Cart> {
    this.lastRestaurant = { id: args.restaurantId, name: args.restaurantName };
    await this.mcp.call("update_food_cart", { ...args, addressId: this.remember(args.addressId) });
    return this.getCart({ addressId: args.addressId });
  }

  async getCart({ addressId }: { addressId: string }): Promise<Cart> {
    const data = await this.mcp.call("get_food_cart", { addressId: this.remember(addressId), ...(this.lastRestaurant ? { restaurantName: this.lastRestaurant.name } : {}) });
    const cart = mapCart(data);
    return { ...cart, restaurantId: cart.restaurantId ?? this.lastRestaurant?.id ?? null, restaurantName: cart.restaurantName ?? this.lastRestaurant?.name ?? null };
  }

  async flushCart(): Promise<void> {
    await this.mcp.call("flush_food_cart", {});
  }

  async fetchCoupons({ restaurantId, addressId }: { restaurantId: string; addressId: string }): Promise<Coupon[]> {
    return mapCoupons(await this.mcp.call("fetch_food_coupons", { restaurantId, addressId: this.remember(addressId) }));
  }

  async applyCoupon({ addressId, couponCode }: { restaurantId: string; addressId: string; couponCode: string }): Promise<Cart> {
    await this.mcp.call("apply_food_coupon", { couponCode, addressId: this.remember(addressId) });
    return this.getCart({ addressId });
  }

  async getAddresses(): Promise<Address[]> {
    const { addresses, defaultId } = mapAddresses(await this.mcp.call("get_addresses"));
    if (!this.lastAddressId) this.lastAddressId = defaultId ?? addresses[0]?.id ?? null;
    return addresses;
  }

  /**
   * Creating a Swiggy address needs the account holder's name and phone, which this app
   * never collects. So in live mode the drop point must already be saved in the batch
   * owner's Swiggy app; we match it by label or text.
   */
  async createAddress({ label, line }: { label: string; line: string }): Promise<Address> {
    const all = await this.getAddresses();
    const needle = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
    const hit = all.find((a) => needle(a.label).includes(needle(label)) || needle(a.line).includes(needle(label)) || (line && needle(a.line).includes(needle(line))));
    if (hit) return hit;
    throw new SwiggyError(`Save “${label}” as an address in the Swiggy app on the batch owner's account, then try again.`, "not_found");
  }

  async placeOrder({ addressId }: { addressId: string; paymentMethod: "Cash" }): Promise<Order> {
    if (!realOrdersAllowed()) {
      throw new SwiggyError("Real Swiggy orders are switched off on this server (SWIGGY_ALLOW_REAL_ORDERS is not \"yes\").", "disabled");
    }
    const at = new Date();
    const cart = await this.getCart({ addressId }); // read right before placing
    if (!cart.items.length) throw new SwiggyError("Cart is empty", "cart_conflict");
    if (cart.to_pay > ORDER_CAP) throw new SwiggyError(`Cart is ₹${cart.to_pay}, over the ₹1,000 cap`, "cap_exceeded");
    const data = await this.mcp.call("place_food_order", { addressId: this.remember(addressId), paymentMethod: PAYMENT_METHOD }, 45_000);
    return mapPlaced(data, { addressId, restaurantId: cart.restaurantId ?? "", restaurantName: cart.restaurantName ?? "", to_pay: cart.to_pay, at });
  }

  async trackOrder({ orderId }: { orderId: string }): Promise<Order> {
    const t = mapTracking(await this.mcp.call("track_food_order", { orderId }));
    const known = (await this.getOrders()).find((o) => o.orderId === orderId);
    return {
      orderId,
      restaurantId: known?.restaurantId ?? "",
      restaurantName: known?.restaurantName ?? "",
      addressId: known?.addressId ?? this.lastAddressId ?? "",
      to_pay: known?.to_pay ?? 0,
      placedAt: known?.placedAt ?? new Date(0).toISOString(),
      ...t,
    };
  }

  async getOrders(): Promise<Order[]> {
    if (!this.lastAddressId) await this.getAddresses();
    if (!this.lastAddressId) return [];
    return mapOrders(await this.mcp.call("get_food_orders", { addressId: this.lastAddressId, orderCount: 15 }), this.lastAddressId);
  }

  /** Read-only health check for the ops screen: tools, saved addresses, open kitchens nearby. */
  async liveCheck(query = "") {
    const tools = await this.mcp.listTools();
    const addresses = await this.getAddresses();
    const addressId = this.lastAddressId;
    const restaurants = addressId ? (await this.searchRestaurants({ addressId, query })).filter((r) => r.availabilityStatus === "OPEN").slice(0, 8) : [];
    // labels only: the batch owner's street addresses never leave the server
    return { tools, addresses: addresses.map((a) => ({ label: a.label, isDefault: a.id === addressId })), restaurants };
  }

  close() {
    return this.mcp.close();
  }
}
