import { parseDietRule } from "@/lib/core/dietParse";
import { mulberry32 } from "@/lib/core/pickup";
import { DEMO_MENU, DEMO_RESTAURANTS } from "@/lib/swiggy/demo";
import { istAt, istDate, now } from "@/lib/time";
import type { DB, DietPollResponse, TopupOrder } from "./types";

export const DEMO_IDS = {
  hostel: "hostel_b",
  student: "stu_demo",
  committee: "com_demo",
  organiser: "org_demo",
  ops: "ops_demo",
  event: "evt_codesprint",
  clubMeet: "evt_clubmeet_prev",
  messAddress: "addr_hostel_b_mess",
} as const;

const FIRST = ["Aarav", "Ishita", "Kabir", "Meera", "Rohan", "Ananya", "Vihaan", "Saanvi", "Arjun", "Diya", "Kunal", "Priya", "Yash", "Tanya", "Nikhil", "Riya", "Aditya", "Sneha", "Harsh", "Pooja", "Dev"];
const LAST = ["Sharma", "Verma", "Gupta", "Singh", "Agarwal", "Mehta", "Jain", "Kapoor", "Rawat", "Mishra", "Yadav", "Bansal"];

/** The three kitchens the seeded add-ons come from (ids sort → shelves 1, 2, 3). */
const TOPUP_ITEMS = ["mi_101_1", "mi_101_3", "mi_101_4", "mi_101_7", "mi_102_1", "mi_102_3", "mi_102_4", "mi_102_6", "mi_103_1", "mi_103_2"];

/** Saturday on or after the given IST date. */
function nextSaturday(date: string): string {
  const d = new Date(`${date}T12:00:00+05:30`);
  const add = (6 - d.getUTCDay() + 7) % 7 || 7;
  d.setUTCDate(d.getUTCDate() + add);
  return d.toISOString().slice(0, 10);
}


export function buildSeed(at: Date = now()): DB {
  const rng = mulberry32(20261220);
  const date = istDate(at);
  const mealTime = istAt(date, "20:00");
  const cutoff = istAt(date, "16:00");

  const db: DB = {
    profiles: [
      { id: DEMO_IDS.student, name: "Demo Student", role: "student", hostel_id: DEMO_IDS.hostel, roll_no: "2408020002" },
      { id: DEMO_IDS.committee, name: "Mess Committee (Hostel B)", role: "committee", hostel_id: DEMO_IDS.hostel, roll_no: null },
      { id: DEMO_IDS.organiser, name: "CodeSprint Organiser", role: "organiser", hostel_id: null, roll_no: null },
      { id: DEMO_IDS.ops, name: "Ops", role: "ops", hostel_id: DEMO_IDS.hostel, roll_no: null },
    ],
    hostels: [{ id: DEMO_IDS.hostel, name: "Hostel B", mess_drop_address_id: DEMO_IDS.messAddress, rack_shelves: 3 }],
    mess_menus: [
      {
        id: `menu_${date}_dinner`,
        hostel_id: DEMO_IDS.hostel,
        date,
        meal: "dinner",
        items: ["Rajma", "rice", "roti"],
        meal_time: mealTime.toISOString(),
        cutoff_at: cutoff.toISOString(),
        entered_by: DEMO_IDS.committee,
      },
    ],
    topup_slots: [
      { id: `slot_${date}_dinner`, mess_menu_id: `menu_${date}_dinner`, status: "open", closes_at: cutoff.toISOString() },
    ],
    topup_orders: [],
    events: [],
    diet_poll_responses: [],
    meal_plans: [],
    batches: [],
    sub_orders: [],
    saved_preferences: [
      {
        organiser_id: DEMO_IDS.organiser,
        favourite_restaurants: ["rst_103", "rst_105", "rst_106"],
        saved_diets: { veg: 14, nonveg: 9, jain: 2 },
      },
    ],
    log: [],
  };

  // 63 seeded add-ons; the demo student's own order makes 64 on screen.
  const usedCodes = new Set<string>(["4821"]);
  for (let i = 0; i < 63; i++) {
    const pick = TOPUP_ITEMS[Math.floor(rng() * TOPUP_ITEMS.length)];
    const item = DEMO_MENU.find((m) => m.id === pick)!;
    let code: string;
    do code = String(1000 + Math.floor(rng() * 9000));
    while (usedCodes.has(code));
    usedCodes.add(code);
    const name = `${FIRST[Math.floor(rng() * FIRST.length)]} ${LAST[Math.floor(rng() * LAST.length)]}`;
    const row: TopupOrder = {
      id: `to_seed_${String(i + 1).padStart(2, "0")}`,
      slot_id: `slot_${date}_dinner`,
      student_id: `stu_seed_${i + 1}`,
      student_name: name,
      restaurant_id: item.restaurantId,
      restaurant_name: restaurantName(item.restaurantId),
      menu_item_id: item.id,
      item_name: item.name,
      price: item.price,
      qty: rng() < 0.12 ? 2 : 1,
      is_veg: item.isVeg,
      pickup_code: code,
      shelf: null,
      status: "confirmed",
      created_at: new Date(cutoff.getTime() - (5 + Math.floor(rng() * 300)) * 60_000).toISOString(),
    };
    db.topup_orders.push(row);
    db.profiles.push({ id: row.student_id, name, role: "student", hostel_id: DEMO_IDS.hostel, roll_no: null });
  }

  // CodeSprint 24h — next Saturday 6 pm → Sunday 6 pm.
  const sat = nextSaturday(date);
  const sun = new Date(`${sat}T12:00:00+05:30`);
  sun.setUTCDate(sun.getUTCDate() + 1);
  db.events.push({
    id: DEMO_IDS.event,
    organiser_id: DEMO_IDS.organiser,
    name: "CodeSprint 24h",
    headcount: 120,
    budget: 40000,
    starts_at: istAt(sat, "18:00").toISOString(),
    ends_at: istAt(sun.toISOString().slice(0, 10), "18:00").toISOString(),
    drop_label: "Lab block gate",
    drop_address_id: null,
    type: "hackathon",
    template_of: null,
    poll_token: "poll_codesprint_7f3k",
  });
  db.events.push({
    id: DEMO_IDS.clubMeet,
    organiser_id: DEMO_IDS.organiser,
    name: "Robotics Club weekly meet",
    headcount: 25,
    budget: 6000,
    starts_at: istAt(date, "18:30").toISOString(),
    ends_at: istAt(date, "20:30").toISOString(),
    drop_label: "Lab block gate",
    drop_address_id: null,
    type: "club_meet",
    template_of: null,
    poll_token: "poll_robotics_2m9q",
  });

  // 118 of 120 poll responses: Veg 68 · Non-veg 42 · Jain 8 · Peanut allergy 3.
  const diets: ("veg" | "nonveg" | "jain")[] = [
    ...Array<"veg">(68).fill("veg"),
    ...Array<"nonveg">(42).fill("nonveg"),
    ...Array<"jain">(8).fill("jain"),
  ];
  // Messy, real-looking answers placed on rows whose diet they actually describe, so the
  // parsed label always matches the text. Totals stay Veg 68 / Non-veg 42 / Jain 8 / Peanut 3.
  const messyAt: Record<number, string> = {
    0: "veg but i eat eggs",
    12: "Vegetarian",
    24: "pure veg, peanut allergy",
    36: "veg, lactose sensitive",
    48: "anything is fine", // unclear → guessed veg (everyone can eat veg), flagged
    60: "veg, allergic to peanuts!!",
    72: "non veg (chicken ok, no beef)",
    84: "nv", // probably non-veg, flagged
    96: "Non-veg, allergic to peanuts",
    110: "jain, no onion garlic pls",
    116: "jain",
  };
  diets.forEach((diet, i) => {
    const raw = messyAt[i] ?? (diet === "veg" ? "Veg" : diet === "nonveg" ? "Non-veg" : "Jain");
    const parsed = parseDietRule(raw);
    if (parsed.diet !== diet) parsed.diet = diet; // only "anything is fine" (veg guess) lands here
    const r: DietPollResponse = {
      id: `poll_${i + 1}`,
      event_id: DEMO_IDS.event,
      respondent_name: `${FIRST[i % FIRST.length]} ${LAST[(i * 7) % LAST.length]}`,
      raw_text: raw,
      parsed,
    };
    db.diet_poll_responses.push(r);
  });

  return db;
}

export function restaurantName(id: string): string {
  return DEMO_RESTAURANTS.find((r) => r.id === id)?.name ?? id;
}
