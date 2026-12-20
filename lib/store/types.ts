import type { Diet } from "@/lib/swiggy/types";

/** Row types — one Firestore collection per type, doc id = primary key. */

export type Role = "student" | "organiser" | "committee" | "ops";

export type Profile = {
  id: string;
  name: string;
  role: Role;
  hostel_id: string | null;
  roll_no: string | null;
  /** Firebase Auth uid for signed-in users (absent for seeded demo profiles) */
  auth_uid?: string | null;
  email?: string | null;
};
export type Hostel = { id: string; name: string; mess_drop_address_id: string; rack_shelves: number };
export type Meal = "breakfast" | "lunch" | "dinner";
export type MessMenu = {
  id: string;
  hostel_id: string;
  date: string;
  meal: Meal;
  items: string[];
  meal_time: string; // ISO
  cutoff_at: string; // ISO
  entered_by: string;
};
export type SlotStatus = "open" | "closed" | "batched" | "delivered";
export type TopupSlot = { id: string; mess_menu_id: string; status: SlotStatus; closes_at: string };
export type TopupOrderStatus = "confirmed" | "batched" | "placed" | "on_the_way" | "on_rack" | "collected" | "cancelled";
export type TopupOrder = {
  id: string;
  slot_id: string;
  student_id: string;
  student_name: string;
  restaurant_id: string;
  restaurant_name: string;
  menu_item_id: string;
  item_name: string;
  price: number;
  qty: number;
  is_veg: boolean;
  pickup_code: string;
  shelf: number | null;
  status: TopupOrderStatus;
  created_at: string;
};
export type EventRow = {
  id: string;
  organiser_id: string;
  name: string;
  headcount: number;
  budget: number;
  starts_at: string;
  ends_at: string;
  drop_label: string;
  drop_address_id: string | null;
  type: "hackathon" | "club_meet";
  template_of: string | null;
  poll_token: string;
};
export type DietPollResponse = {
  id: string;
  event_id: string;
  respondent_name: string;
  raw_text: string;
  parsed: { diet: Diet; allergies: string[]; notes: string; confidence: number } | null;
};
export type MealPlanStatus = "draft" | "approved" | "ordering" | "done";
export type MealPlanRow = {
  id: string;
  event_id: string;
  version: number;
  plan: unknown;
  total: number;
  per_head: number;
  status: MealPlanStatus;
};
export type BatchStatus = "awaiting_confirmation" | "confirmed" | "placing" | "placed" | "delivered" | "failed";
export type Batch = {
  id: string;
  source: "topup" | "event";
  source_id: string; // slot id or meal plan id
  label: string;
  restaurant_id: string;
  restaurant_name: string;
  scheduled_place_at: string;
  status: BatchStatus;
  shelf: number | null;
  confirmed_by: string | null;
  confirmed_at: string | null;
  plan_version: number | null;
};
export type SubOrderStatus = "pending" | "placing" | "placed" | "ACCEPTED" | "PREPARING" | "PICKED_UP" | "DELIVERED" | "failed";
export type SubOrder = {
  id: string;
  batch_id: string;
  idempotency_key: string;
  cart: { menu_item_id: string; name: string; price: number; quantity: number }[];
  line_keys: string[];
  item_total: number;
  to_pay: number | null;
  swiggy_order_id: string | null;
  status: SubOrderStatus;
  eta_text: string | null;
  last_polled_at: string | null;
  error: string | null;
  attempts: number;
  attempt_started_at: string | null;
};
export type SavedPreferences = { organiser_id: string; favourite_restaurants: string[]; saved_diets: Record<string, number> };

export type DB = {
  profiles: Profile[];
  hostels: Hostel[];
  mess_menus: MessMenu[];
  topup_slots: TopupSlot[];
  topup_orders: TopupOrder[];
  events: EventRow[];
  diet_poll_responses: DietPollResponse[];
  meal_plans: MealPlanRow[];
  batches: Batch[];
  sub_orders: SubOrder[];
  saved_preferences: SavedPreferences[];
  log: { at: string; kind: string; message: string }[];
};
