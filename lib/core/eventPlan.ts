import { z } from "zod";
import { addMinutes } from "@/lib/time";
import type { Diet, MenuItem, Restaurant } from "@/lib/swiggy/types";
import type { DietCounts } from "./dietParse";
import { splitOrders } from "./splitOrders";

/* ------------------------------------------------------------------ schema */

export const DietTag = z.enum(["veg", "nonveg", "jain", "vegan", "all"]);

export const PlanItem = z.object({
  menuItemId: z.string(),
  name: z.string(),
  price: z.number(),
  qty: z.number().int().positive(),
  dietTag: DietTag,
  confirmWithRestaurant: z.boolean().default(false),
});
export const PlanKitchen = z.object({
  restaurantId: z.string(),
  restaurantName: z.string(),
  items: z.array(PlanItem).min(1),
  subtotal: z.number(),
  subOrders: z.number().int(),
});
export const PlanMeal = z.object({
  mealName: z.string(),
  time: z.string(),
  kitchens: z.array(PlanKitchen).min(1).max(2),
  subtotal: z.number(),
});
export const MealPlanSchema = z.object({
  meals: z.array(PlanMeal).min(1),
  total: z.number(),
  perHead: z.number(),
  warnings: z.array(z.string()),
  source: z.enum(["gemini", "rules"]),
});
export type MealPlan = z.infer<typeof MealPlanSchema>;
export type PlanMealT = z.infer<typeof PlanMeal>;

/* ------------------------------------------------------------------ meal specs */

type Kind = "dinner" | "snacks" | "breakfast";
export type MealSpec = { mealName: string; offsetMin: number; share: number; maxKitchens: number; kind: Kind };

const CATS: Record<Kind, { main: string[]; addOn: string[] }> = {
  dinner: { main: ["Thali", "Biryani", "Mains"], addOn: [] },
  snacks: { main: ["Snacks", "Rolls", "Starters"], addOn: ["Beverages", "Shakes", "Lassi"] },
  breakfast: { main: ["Breakfast"], addOn: ["Beverages"] },
};

export function mealSpecs(type: "hackathon" | "club_meet", startsAt: Date, endsAt: Date): MealSpec[] {
  if (type === "club_meet") return [{ mealName: "Meet snacks", offsetMin: 30, share: 1, maxKitchens: 1, kind: "snacks" }];
  const hours = (endsAt.getTime() - startsAt.getTime()) / 3_600_000;
  const specs: MealSpec[] = [
    { mealName: "Dinner", offsetMin: 180, share: 0.45, maxKitchens: 2, kind: "dinner" },
    { mealName: "Late snacks", offsetMin: 420, share: 0.2, maxKitchens: 1, kind: "snacks" },
    { mealName: "Breakfast", offsetMin: 840, share: 0.35, maxKitchens: 1, kind: "breakfast" },
  ];
  return specs.filter((s) => s.offsetMin / 60 < hours);
}

/* ------------------------------------------------------------------ diet + allergy rules */

const NON_JAIN = /\b(onion|garlic|aloo|potato|carrot|beet|radish|ginger)\b/i;
const DAIRY = /\b(paneer|lassi|curd|dahi|milk|shake|butter|cheese|raita|malai|chaas)\b/i;

const ALLERGEN_WORDS: Record<string, RegExp> = {
  // also dishes that commonly contain peanuts even when the menu text doesn't say so
  peanut: /\b(peanuts?|groundnuts?|moongphali|poha|chivda|chiwda|chikki|sabudana|satay|kung pao|thai curry|peanut chutney)\b/i,
  "tree nut": /\b(cashews?|kaju|almonds?|badam|walnuts?|nuts?|korma|shahi|malai kofta|navratan|kaju katli|badam milk)\b/i,
  gluten: /\b(naan|roti|paratha|bread|sandwich|wheat|noodles?)\b/i,
  shellfish: /\b(prawns?|shrimps?|crabs?)\b/i,
  soy: /\b(soy|soya)\b/i,
  sesame: /\b(sesame|til)\b/i,
};

/** Whether `item` suits a diet group; `confirm` = suits it only with the kitchen's confirmation. */
function fits(group: Diet, m: MenuItem): { ok: boolean; confirm: boolean } {
  const text = `${m.name} ${m.description}`;
  if (group === "nonveg") return { ok: true, confirm: false };
  if (!m.isVeg) return { ok: false, confirm: false };
  if (group === "veg") return { ok: true, confirm: false };
  if (group === "vegan") return DAIRY.test(text) ? { ok: false, confirm: false } : { ok: true, confirm: true };
  // jain
  if (m.tags.includes("jain")) return { ok: true, confirm: false };
  return NON_JAIN.test(text) ? { ok: false, confirm: false } : { ok: true, confirm: true };
}

export function mentionsAllergen(m: Pick<MenuItem, "name" | "description">, allergy: string): boolean {
  const re = ALLERGEN_WORDS[allergy] ?? new RegExp(`\\b${allergy.replace(/[^a-z ]/gi, "")}`, "i");
  return re.test(`${m.name} ${m.description}`);
}

/** Never let any text claim a dish is free of an allergen. */
export function sanitize(text: string): string {
  return text.replace(/\b[\w-]*(nut|peanut|allergen|gluten|dairy|soy|sesame)[\s-]?free\b/gi, "confirm with restaurant");
}

export function allergyWarnings(counts: DietCounts): string[] {
  return Object.entries(counts.allergies)
    .filter(([, n]) => n > 0)
    .map(
      ([a, n]) =>
        `${n} ${n === 1 ? "person has" : "people have"} a ${a} allergy. Menus don't list ingredients, so confirm with the restaurant for every dish they eat. Dishes that mention ${a}, or usually contain it (like poha for peanut), were left out.`,
    );
}

/* ------------------------------------------------------------------ rule-based planner */

type Ctx = { restaurants: Restaurant[]; menu: MenuItem[]; favourites: string[]; excluded: string[] };

function groupsOf(c: DietCounts): [Diet, number][] {
  return (["veg", "nonveg", "jain", "vegan"] as Diet[]).map((g) => [g, c[g]] as [Diet, number]).filter(([, n]) => n > 0);
}

function pick(items: MenuItem[], cats: string[], group: Diet, cap: number) {
  const prefer = (m: MenuItem) => (group === "nonveg" ? (m.isVeg ? 0 : 1) : 0); // non-veg group gets non-veg first
  const cands = items
    .filter((m) => cats.includes(m.category) && m.price <= cap)
    .map((m) => ({ m, f: fits(group, m) }))
    .filter((x) => x.f.ok)
    .sort((a, b) => prefer(b.m) - prefer(a.m) || Number(a.f.confirm) - Number(b.f.confirm) || b.m.price - a.m.price);
  return cands[0] ?? null;
}

/**
 * Deterministic planner (also the fallback when Gemini is unavailable or its plan fails
 * validation). Per meal it tries each open kitchen as the main kitchen, covers every
 * diet group within ≤ maxKitchens, and keeps the best-covered, best-value option.
 */
export function planEventRules(args: {
  headcount: number;
  budget: number;
  startsAt: Date;
  endsAt: Date;
  type: "hackathon" | "club_meet";
  counts: DietCounts;
} & Ctx): MealPlan {
  const { counts } = args;
  const allergies = Object.keys(counts.allergies).filter((a) => counts.allergies[a] > 0);
  const open = new Set(args.restaurants.filter((r) => r.availabilityStatus === "OPEN" && !args.excluded.includes(r.id)).map((r) => r.id));
  const menu = args.menu.filter((m) => open.has(m.restaurantId) && !allergies.some((a) => mentionsAllergen(m, a)));
  const name = (id: string) => args.restaurants.find((r) => r.id === id)?.name ?? id;
  const groups = groupsOf(counts);
  const warnings: string[] = [];

  const meals: PlanMealT[] = [];
  for (const spec of mealSpecs(args.type, args.startsAt, args.endsAt)) {
    const perHead = (args.budget * spec.share) / Math.max(1, counts.total || args.headcount);
    const cap = perHead * 1.25;
    const cats = CATS[spec.kind];

    type Option = { kitchens: Map<string, z.infer<typeof PlanItem>[]>; covered: number; quality: number; cost: number; fav: number };
    let best: Option | null = null;
    const ideal = (g: Diet, m: MenuItem) => (g === "nonveg" ? !m.isVeg : g === "jain" ? m.tags.includes("jain") : true);
    const shareBudget = args.budget * spec.share;
    const better = (a: Option, b: Option | null) => {
      if (!b) return true;
      if (a.covered !== b.covered) return a.covered > b.covered;
      const aIn = a.cost <= shareBudget, bIn = b.cost <= shareBudget;
      if (aIn !== bIn) return aIn;
      if (a.quality !== b.quality) return a.quality > b.quality;
      if (a.fav !== b.fav) return a.fav > b.fav;
      return Math.abs(a.cost - shareBudget) < Math.abs(b.cost - shareBudget);
    };

    for (const k1 of [...open]) {
      const kitchens = new Map<string, z.infer<typeof PlanItem>[]>();
      let covered = 0;
      let quality = 0;
      let cost = 0;
      const add = (kid: string, m: MenuItem, qty: number, tag: z.infer<typeof DietTag>, confirm: boolean) => {
        const list = kitchens.get(kid) ?? [];
        const ex = list.find((x) => x.menuItemId === m.id && x.dietTag === tag);
        if (ex) ex.qty += qty;
        else list.push({ menuItemId: m.id, name: m.name, price: m.price, qty, dietTag: tag, confirmWithRestaurant: confirm });
        kitchens.set(kid, list);
        cost += m.price * qty;
      };
      const mainIn = (kid: string, g: Diet) => pick(menu.filter((m) => m.restaurantId === kid), cats.main, g, cap);
      const serve = (kid: string, g: Diet, n: number) => {
        const items = menu.filter((m) => m.restaurantId === kid);
        const main = pick(items, cats.main, g, cap)!;
        add(kid, main.m, n, g, main.f.confirm || allergies.length > 0);
        if (ideal(g, main.m)) quality += n;
        const left = cap - main.m.price;
        const extra = cats.addOn.length ? pick(items, cats.addOn, g, Math.min(left, perHead - main.m.price + 10)) : null;
        if (extra && extra.m.price <= left) add(kid, extra.m, n, g, extra.f.confirm || allergies.length > 0);
      };
      const secondCands = (g: Diet) => {
        const second = [...kitchens.keys()].find((k) => k !== k1);
        if (second) return [second];
        if (kitchens.size >= spec.maxKitchens) return [];
        const score = (k: string) => menu.filter((m) => m.restaurantId === k && m.tags.includes(g)).length;
        return [...open].filter((k) => k !== k1).sort((a, b) => score(b) - score(a));
      };
      for (const [g, n] of groups) {
        const here = mainIn(k1, g);
        let kid: string | null = here ? k1 : null;
        // A group that would only get a second-best dish here (e.g. Jain without a Jain tag,
        // non-veg with only veg) may use the meal's second kitchen instead.
        if (spec.maxKitchens > 1 && (!here || !ideal(g, here.m))) {
          const alt = secondCands(g).find((k) => {
            const p = mainIn(k, g);
            return p && ideal(g, p.m);
          });
          if (alt) kid = alt;
          else if (!here) kid = secondCands(g).find((k) => mainIn(k, g)) ?? null;
        }
        if (!kid) continue;
        serve(kid, g, n);
        covered += n;
      }
      if (kitchens.size === 0 || kitchens.size > spec.maxKitchens) continue;
      const fav = [...kitchens.keys()].filter((k) => args.favourites.includes(k)).length;
      const opt: Option = { kitchens, covered, quality, cost, fav };
      if (cost <= shareBudget * 1.1 && better(opt, best)) best = opt;
    }

    if (!best) {
      warnings.push(`${spec.mealName}: no open kitchen fits the budget — try a higher budget or swap restaurants.`);
      continue;
    }
    if (best.covered < counts.total) warnings.push(`${spec.mealName}: ${counts.total - best.covered} people's diets couldn't be covered by open kitchens.`);

    const kitchens = [...best.kitchens].map(([rid, items]) => {
      const subtotal = items.reduce((a, i) => a + i.price * i.qty, 0);
      const subOrders = splitOrders(items.map((i, n) => ({ key: `${i.menuItemId}:${n}`, menuItemId: i.menuItemId, name: i.name, price: i.price, qty: i.qty }))).length;
      return { restaurantId: rid, restaurantName: name(rid), items, subtotal, subOrders };
    });
    meals.push({
      mealName: spec.mealName,
      time: addMinutes(args.startsAt, spec.offsetMin).toISOString(),
      kitchens,
      subtotal: kitchens.reduce((a, k) => a + k.subtotal, 0),
    });
  }

  if (meals.some((m) => m.kitchens.some((k) => k.items.some((i) => i.dietTag === "jain" && i.confirmWithRestaurant))))
    warnings.push("Jain items without a Jain tag on the menu: confirm no onion, garlic or root vegetables with the restaurant.");
  warnings.unshift(...allergyWarnings(counts));
  const total = meals.reduce((a, m) => a + m.subtotal, 0);
  return { meals, total, perHead: Math.round(total / Math.max(1, args.headcount)), warnings: warnings.map(sanitize), source: "rules" };
}

/* ------------------------------------------------------------------ validation (AI output) */

/**
 * Re-check any plan (especially Gemini's) against the fetched menu: every item must exist
 * at an OPEN kitchen at its real price, ≤ 2 kitchens per meal, total ≤ budget, every diet
 * group covered, no dish that mentions an allergen. Prices and totals are recomputed.
 */
export function validatePlan(
  plan: MealPlan,
  args: { budget: number; headcount: number; counts: DietCounts; restaurants: Restaurant[]; menu: MenuItem[] },
): { ok: true; plan: MealPlan } | { ok: false; reason: string } {
  const open = new Set(args.restaurants.filter((r) => r.availabilityStatus === "OPEN").map((r) => r.id));
  const byId = new Map(args.menu.map((m) => [m.id, m]));
  const allergies = Object.keys(args.counts.allergies).filter((a) => args.counts.allergies[a] > 0);
  const meals: PlanMealT[] = [];
  for (const meal of plan.meals) {
    if (meal.kitchens.length > 2) return { ok: false, reason: `${meal.mealName} uses more than 2 kitchens` };
    const kitchens = [];
    const coveredBy: Record<string, number> = {};
    for (const k of meal.kitchens) {
      if (!open.has(k.restaurantId)) return { ok: false, reason: `${k.restaurantName} is not open` };
      const items = [];
      for (const i of k.items) {
        const m = byId.get(i.menuItemId);
        if (!m || m.restaurantId !== k.restaurantId) return { ok: false, reason: `${i.name} is not on ${k.restaurantName}'s menu` };
        if (allergies.some((a) => mentionsAllergen(m, a))) return { ok: false, reason: `${m.name} mentions an allergen` };
        if (i.dietTag !== "all" && i.dietTag !== "nonveg" && !m.isVeg) return { ok: false, reason: `${m.name} is non-veg but tagged ${i.dietTag}` };
        items.push({ ...i, name: m.name, price: m.price, confirmWithRestaurant: i.confirmWithRestaurant || allergies.length > 0 });
        coveredBy[i.dietTag] = Math.max(coveredBy[i.dietTag] ?? 0, i.qty);
      }
      const subtotal = items.reduce((a, i) => a + i.price * i.qty, 0);
      const subOrders = splitOrders(items.map((i, n) => ({ key: `${i.menuItemId}:${n}`, menuItemId: i.menuItemId, name: i.name, price: i.price, qty: i.qty }))).length;
      kitchens.push({ ...k, items, subtotal, subOrders });
    }
    for (const g of ["veg", "nonveg", "jain", "vegan"] as const) {
      const need = args.counts[g];
      const have = (coveredBy[g] ?? 0) + (coveredBy.all ?? 0);
      if (need > 0 && have < need) return { ok: false, reason: `${meal.mealName} feeds ${have} of ${need} ${g}` };
    }
    meals.push({ ...meal, kitchens, subtotal: kitchens.reduce((a, k) => a + k.subtotal, 0) });
  }
  const total = meals.reduce((a, m) => a + m.subtotal, 0);
  if (total > args.budget) return { ok: false, reason: `total ₹${total} is over the ₹${args.budget} budget` };
  const warnings = [...new Set([...allergyWarnings(args.counts), ...plan.warnings.map(sanitize)])];
  return { ok: true, plan: { ...plan, meals, total, perHead: Math.round(total / Math.max(1, args.headcount)), warnings } };
}
