import { z } from "zod";

/**
 * Shapes our app relies on from the Swiggy Food MCP server. Every tool result
 * (`result.structuredContent` in live mode) is parsed through these schemas.
 */

export const Diet = z.enum(["veg", "nonveg", "jain", "vegan"]);
export type Diet = z.infer<typeof Diet>;

export const RestaurantSchema = z.object({
  id: z.string(),
  name: z.string(),
  cuisines: z.array(z.string()).default([]),
  availabilityStatus: z.string(),
  deliveryTimeMins: z.number().optional(),
  minOrder: z.number().default(0),
  tags: z.array(z.string()).default([]),
});
export type Restaurant = z.infer<typeof RestaurantSchema>;

export const MenuItemSchema = z.object({
  id: z.string(),
  restaurantId: z.string(),
  name: z.string(),
  description: z.string().default(""),
  price: z.number(),
  isVeg: z.boolean(),
  category: z.string().default("Menu"),
  tags: z.array(z.string()).default([]),
});
export type MenuItem = z.infer<typeof MenuItemSchema>;

export const CartItemInput = z.object({
  menu_item_id: z.string(),
  quantity: z.number().int().positive(),
});
export type CartItemInput = z.infer<typeof CartItemInput>;

export const CartSchema = z.object({
  restaurantId: z.string().nullable(),
  restaurantName: z.string().nullable(),
  items: z.array(
    z.object({ menu_item_id: z.string(), name: z.string(), price: z.number(), quantity: z.number() }),
  ),
  item_total: z.number(),
  taxes: z.number(),
  fees: z.number(),
  discount: z.number(),
  to_pay: z.number(),
  couponCode: z.string().nullable(),
});
export type Cart = z.infer<typeof CartSchema>;

export const CouponSchema = z.object({
  id: z.string(), // the coupon `id` is the code
  description: z.string(),
  discount: z.number(),
  minOrder: z.number().default(0),
  paymentMethods: z.array(z.string()).default(["Cash", "Online"]),
});
export type Coupon = z.infer<typeof CouponSchema>;

export const AddressSchema = z.object({
  id: z.string(),
  label: z.string(),
  line: z.string(),
});
export type Address = z.infer<typeof AddressSchema>;

export const OrderStatus = z.enum(["PLACED", "ACCEPTED", "PREPARING", "PICKED_UP", "DELIVERED", "CANCELLED"]);
export type OrderStatus = z.infer<typeof OrderStatus>;

export const OrderSchema = z.object({
  orderId: z.string(),
  restaurantId: z.string(),
  restaurantName: z.string(),
  addressId: z.string(),
  to_pay: z.number(),
  orderStatus: OrderStatus,
  etaText: z.string(),
  placedAt: z.string(),
});
export type Order = z.infer<typeof OrderSchema>;

/** Hard limits from the Builders Club programme (see master prompt §2). */
export const ORDER_CAP = 1000;
export const SPLIT_BUFFER = 60;
export const PAYMENT_METHOD = "Cash" as const;
export const TRACK_POLL_MIN_MS = 10_000;
