import type { Diet } from "@/lib/swiggy/types";

export type ParsedDiet = { diet: Diet; allergies: string[]; notes: string; confidence: number };

const ALLERGENS: [RegExp, string][] = [
  [/\b(pea ?nuts?|groundnuts?|moongphali)\b/i, "peanut"],
  [/\b(tree ?nuts?|cashews?|almonds?|walnuts?|kaju|badam)\b/i, "tree nut"],
  [/\b(gluten|wheat|celiac|coeliac)\b/i, "gluten"],
  [/\b(shellfish|prawns?|shrimps?|crabs?)\b/i, "shellfish"],
  [/\b(soy|soya)\b/i, "soy"],
  [/\b(sesame|til)\b/i, "sesame"],
];

/**
 * Rule-based diet-poll parser ("veg but eat eggs", "jain, no onion garlic",
 * "allergic to peanuts"). Also the fallback when the AI parser is unavailable.
 * Low confidence (< 0.7) rows are flagged for the organiser to fix in one tap.
 */
export function parseDietRule(raw: string): ParsedDiet {
  const t = raw.toLowerCase();
  const notes: string[] = [];
  let diet: Diet = "veg";
  let confidence = 0.95;

  if (/\bnon[\s-]?veg|\bnon[\s-]?vegetarian|\bchicken|\bmutton|\bfish|\bmeat|\bbeef|\bpork/.test(t)) diet = "nonveg";
  else if (/\bnv\b/.test(t)) {
    diet = "nonveg";
    confidence = 0.55;
  } else if (/\bjain\b/.test(t)) diet = "jain";
  else if (/\bvegan\b/.test(t)) diet = "vegan";
  else if (/\bveg\b|\bvegetarian\b|\bveggie\b|\bpure veg\b/.test(t)) diet = "veg";
  else confidence = 0.4; // "anything is fine", empty, unclear

  if (diet === "veg" && /\beggs?\b|eggetarian/.test(t)) notes.push("eats eggs");
  if (/no onion|no garlic/.test(t) && diet !== "jain") notes.push("no onion / garlic");
  if (/lactose|dairy[- ]free|no dairy|no milk/.test(t)) notes.push("lactose sensitive");
  if (/beef/.test(t) && /\bno\b/.test(t)) notes.push("no beef");

  const allergies = /allerg|intoleran|can'?t eat|cannot eat|no /.test(t) || ALLERGENS.some(([re]) => re.test(t))
    ? ALLERGENS.filter(([re]) => re.test(t)).map(([, a]) => a)
    : [];

  return { diet, allergies, notes: notes.join(", "), confidence };
}

export type DietCounts = { veg: number; nonveg: number; jain: number; vegan: number; allergies: Record<string, number>; total: number };

export function countDiets(rows: { parsed: ParsedDiet | null }[]): DietCounts {
  const c: DietCounts = { veg: 0, nonveg: 0, jain: 0, vegan: 0, allergies: {}, total: 0 };
  for (const r of rows) {
    if (!r.parsed) continue;
    c[r.parsed.diet] += 1;
    c.total += 1;
    for (const a of r.parsed.allergies) c.allergies[a] = (c.allergies[a] ?? 0) + 1;
  }
  return c;
}

/** Scale saved diet counts to a new headcount ("repeat last week for 25"). */
export function scaleDiets(saved: Record<string, number>, headcount: number): DietCounts {
  const keys = ["veg", "nonveg", "jain", "vegan"] as const;
  const sum = keys.reduce((a, k) => a + (saved[k] ?? 0), 0) || 1;
  const out: DietCounts = { veg: 0, nonveg: 0, jain: 0, vegan: 0, allergies: {}, total: headcount };
  let given = 0;
  for (const k of keys) {
    out[k] = Math.floor(((saved[k] ?? 0) / sum) * headcount);
    given += out[k];
  }
  out.veg += headcount - given; // remainder to the largest default group
  return out;
}
