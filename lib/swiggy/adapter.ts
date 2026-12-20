import type { Address, Cart, CartItemInput, Coupon, MenuItem, Order, Restaurant } from "./types";

/**
 * One interface, two implementations: `DemoSwiggyAdapter` (deterministic mock, default)
 * and `LiveSwiggyAdapter` (real Food MCP server). Switch with SWIGGY_MODE=demo|live.
 */
export interface SwiggyAdapter {
  readonly mode: "demo" | "live";
  searchRestaurants(args: { addressId: string; query?: string }): Promise<Restaurant[]>;
  getMenu(args: { addressId: string; restaurantId: string }): Promise<MenuItem[]>;
  searchMenu(args: { addressId: string; query: string }): Promise<MenuItem[]>;
  updateCart(args: {
    addressId: string;
    restaurantId: string;
    restaurantName: string;
    cartItems: CartItemInput[];
  }): Promise<Cart>;
  getCart(args: { addressId: string }): Promise<Cart>;
  flushCart(): Promise<void>;
  fetchCoupons(args: { restaurantId: string; addressId: string }): Promise<Coupon[]>;
  applyCoupon(args: { restaurantId: string; addressId: string; couponCode: string }): Promise<Cart>;
  getAddresses(): Promise<Address[]>;
  createAddress(args: { label: string; line: string }): Promise<Address>;
  placeOrder(args: { addressId: string; paymentMethod: "Cash" }): Promise<Order>;
  trackOrder(args: { orderId: string }): Promise<Order>;
  getOrders(): Promise<Order[]>;
}

export type SwiggyMode = "demo" | "live";

export function swiggyMode(): SwiggyMode {
  return process.env.SWIGGY_MODE === "live" ? "live" : "demo";
}

/** COD-only prototype: drop coupons that need online payment. */
export function codEligible(coupons: Coupon[]): Coupon[] {
  return coupons.filter((c) => c.paymentMethods.includes("Cash"));
}
