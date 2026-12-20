import type { MenuItem, Restaurant } from "@/lib/swiggy/types";

export type Suggestion = {
  restaurantId: string;
  restaurantName: string;
  menuItemId: string;
  name: string;
  price: number;
  isVeg: boolean;
  reason: string;
};

export const GAP_QUERIES = ["paneer", "egg", "lassi", "shake", "curd", "salad"];

const MAIN = /\b(paneer|egg|chicken|soya|chaap|tikka)\b/i;
const DRINK = /\b(lassi|shake|chaas|coffee)\b/i;
const SIDE = /\b(curd|salad|sprouts?|fruit|raita)\b/i;
const COOLING = /\b(lassi|chaas)\b/i;

type Kind = "main" | "drink" | "side" | "other";
const kindOf = (m: MenuItem): Kind => (DRINK.test(m.name) ? "drink" : MAIN.test(m.name) ? "main" : SIDE.test(m.name) ? "side" : "other");

/**
 * Rule-based mess gap suggester (the fallback the Gemini planner is validated against):
 * ₹30–70 items from OPEN kitchens that complement tonight's mess. A balanced pick — one
 * veg main, one non-veg main (if the diet allows), a cooling drink, a side, then the next
 * best main. Only items present in the fetched menu data are ever returned.
 */
export function suggestTopups(args: {
  messItems: string[];
  restaurants: Restaurant[];
  menu: MenuItem[];
  diet: "veg" | "nonveg" | "jain" | "vegan";
  limit?: number;
}): { headline: string; suggestions: Suggestion[] } {
  const open = new Map(args.restaurants.filter((r) => r.availabilityStatus === "OPEN").map((r) => [r.id, r]));
  const lead = args.messItems[0]?.toLowerCase() ?? "dinner";
  const proteinHeavy = /\b(paneer|egg|chicken|fish|mutton)\b/i.test(args.messItems.join(" "));
  const headline = proteinHeavy ? "Something cool on the side?" : "Add some protein?";

  const pool = args.menu.filter(
    (m) =>
      open.has(m.restaurantId) &&
      m.price >= 30 &&
      m.price <= 70 &&
      (args.diet === "nonveg" || m.isVeg) &&
      (args.diet !== "jain" || m.tags.includes("jain")) &&
      (args.diet !== "vegan" || !/\b(lassi|curd|paneer|shake|dahi|milk|chaas)\b/i.test(m.name)),
  );

  // closer to ₹50 is better; protein, cooling drinks and curries (go with roti/rice) get a nudge
  const score = (m: MenuItem) =>
    (m.tags.includes("protein") ? 1 : 0) +
    (COOLING.test(m.name) ? 0.5 : 0) +
    (/\bcurry\b/i.test(m.name) ? 0.1 : 0) -
    Math.abs(m.price - 50) / 100;
  const ranked = [...pool].sort((a, b) => score(b) - score(a));

  const reason = (m: MenuItem) => {
    if (/\bpaneer\b/i.test(m.name)) return `Protein to go with ${lead}`;
    if (/\begg\b/i.test(m.name)) return "Cheap protein that pairs with roti";
    if (/\b(soya|chaap|chicken)\b/i.test(m.name)) return "Protein-packed side";
    if (COOLING.test(m.name)) return `Cools down a spicy ${lead}`;
    if (/\bshake\b/i.test(m.name)) return "Filling post-dinner shake";
    if (SIDE.test(m.name)) return "Adds freshness and fibre";
    return "Complements tonight's mess menu";
  };

  const picked: MenuItem[] = [];
  const take = (f: (m: MenuItem) => boolean) => {
    const m = ranked.find((x) => !picked.includes(x) && f(x));
    if (m) picked.push(m);
  };
  if (!proteinHeavy) {
    take((m) => kindOf(m) === "main" && m.isVeg);
    take((m) => kindOf(m) === "main" && !m.isVeg);
  }
  take((m) => kindOf(m) === "drink" && COOLING.test(m.name));
  take((m) => kindOf(m) === "side");
  take((m) => kindOf(m) === "main" || kindOf(m) === "drink");
  while (picked.length < Math.min(args.limit ?? 5, ranked.length)) take(() => true);

  return {
    headline,
    suggestions: picked.slice(0, args.limit ?? 5).map((m) => ({
      restaurantId: m.restaurantId,
      restaurantName: open.get(m.restaurantId)!.name,
      menuItemId: m.id,
      name: m.name,
      price: m.price,
      isVeg: m.isVeg,
      reason: reason(m),
    })),
  };
}

/** Guard used for AI output too: drop anything not in the fetched menu or out of range. */
export function validateSuggestions(s: Suggestion[], menu: MenuItem[]): Suggestion[] {
  const byId = new Map(menu.map((m) => [m.id, m]));
  return s.filter((x) => {
    const m = byId.get(x.menuItemId);
    return m && m.restaurantId === x.restaurantId && m.price === x.price && x.price >= 30 && x.price <= 70;
  });
}
