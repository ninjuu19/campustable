import "server-only";
import { z } from "zod";
import { parseDietRule, type DietCounts, type ParsedDiet } from "@/lib/core/dietParse";
import { MealPlanSchema, mealSpecs, planEventRules, sanitize, validatePlan, type MealPlan } from "@/lib/core/eventPlan";
import { suggestTopups, validateSuggestions, type Suggestion } from "@/lib/core/suggest";
import type { Diet, MenuItem, Restaurant } from "@/lib/swiggy/types";
import { aiAvailable, generateStructured } from "./gemini";
import { DIET_SYSTEM, MESS_SYSTEM, PLAN_SYSTEM } from "./prompts";

/** The one entry point for AI features. Every function falls back to the rule-based version. */

const menuLine = (m: MenuItem, r?: Restaurant) =>
  `${m.id} | ${r?.name ?? m.restaurantId} (${m.restaurantId}) | ${m.name} | ₹${m.price} | ${m.isVeg ? "veg" : "non-veg"} | ${m.category}${m.tags.length ? ` | tags: ${m.tags.join(",")}` : ""}${m.description ? ` | ${m.description}` : ""}`;

/* ---------------------------------------------------------------- mess gap suggester */

/**
 * Students and poll attendees wait on these screens, so Gemini gets a short deadline and
 * the rule-based answer takes over after it. (The organiser's full meal plan keeps the
 * longer default: that screen shows "Planning…".)
 */
const INTERACTIVE_AI_MS = 8_000;

const SuggestOut = z.object({
  headline: z.string().max(60),
  suggestions: z
    .array(z.object({ restaurantId: z.string(), menuItemId: z.string(), name: z.string(), price: z.number(), reason: z.string().max(80) }))
    .min(1)
    .max(5),
});

export async function suggestMessTopups(args: {
  messItems: string[];
  restaurants: Restaurant[];
  menu: MenuItem[];
  diet: Diet;
}): Promise<{ headline: string; suggestions: Suggestion[]; source: "gemini" | "rules" }> {
  const fallback = () => ({ ...suggestTopups(args), source: "rules" as const });
  if (!aiAvailable()) return fallback();
  const open = args.restaurants.filter((r) => r.availabilityStatus === "OPEN");
  const menu = args.menu.filter((m) => open.some((r) => r.id === m.restaurantId) && m.price >= 30 && m.price <= 70);
  const res = await generateStructured({
    system: MESS_SYSTEM,
    prompt: `Tonight's mess: ${args.messItems.join(", ")}\nStudent diet: ${args.diet}\nMenu items you may choose from (id | kitchen | name | price | type | category | details):\n${menu
      .map((m) => menuLine(m, open.find((r) => r.id === m.restaurantId)))
      .join("\n")}`,
    schema: SuggestOut,
    timeoutMs: INTERACTIVE_AI_MS,
  });
  if ("error" in res) return fallback();
  const byId = new Map(menu.map((m) => [m.id, m]));
  const mapped: Suggestion[] = res.data.suggestions.flatMap((s) => {
    const m = byId.get(s.menuItemId);
    if (!m || (args.diet !== "nonveg" && !m.isVeg)) return [];
    return [{ restaurantId: m.restaurantId, restaurantName: open.find((r) => r.id === m.restaurantId)!.name, menuItemId: m.id, name: m.name, price: s.price, isVeg: m.isVeg, reason: sanitize(s.reason) }];
  });
  // Only items that exist in the fetched menu at their real price survive.
  const valid = validateSuggestions(mapped, args.menu);
  if (valid.length < 3) return fallback();
  return { headline: res.data.headline, suggestions: valid, source: "gemini" };
}

/* ---------------------------------------------------------------- diet poll parser */

const DietOut = z.object({
  rows: z.array(
    z.object({
      index: z.number().int(),
      diet: z.enum(["veg", "nonveg", "jain", "vegan"]),
      allergies: z.array(z.string()),
      notes: z.string(),
      confidence: z.number().min(0).max(1),
    }),
  ),
});

export async function parseDietAnswers(raw: string[]): Promise<{ parsed: ParsedDiet[]; source: "gemini" | "rules" }> {
  const rules = raw.map(parseDietRule);
  if (!aiAvailable() || raw.length === 0) return { parsed: rules, source: "rules" };
  const res = await generateStructured({
    system: DIET_SYSTEM,
    prompt: raw.map((r, i) => `${i}: ${JSON.stringify(r)}`).join("\n"),
    schema: DietOut,
    timeoutMs: INTERACTIVE_AI_MS,
  });
  if ("error" in res) return { parsed: rules, source: "rules" };
  const out = rules.map((r, i) => {
    const ai = res.data.rows.find((x) => x.index === i);
    if (!ai) return r;
    // Allergies are safety data: keep every allergy either parser found.
    const allergies = [...new Set([...r.allergies, ...ai.allergies.map((a) => a.toLowerCase().replace(/s$/, ""))])];
    return { diet: ai.diet, allergies, notes: ai.notes, confidence: Math.min(ai.confidence, r.confidence < 0.5 ? 0.6 : 1) };
  });
  return { parsed: out, source: "gemini" };
}

/* ---------------------------------------------------------------- event meal planner */

export async function planEvent(args: {
  headcount: number;
  budget: number;
  startsAt: Date;
  endsAt: Date;
  type: "hackathon" | "club_meet";
  counts: DietCounts;
  restaurants: Restaurant[];
  menu: MenuItem[];
  favourites: string[];
  excluded: string[];
}): Promise<MealPlan> {
  const rules = () => planEventRules(args);
  if (!aiAvailable()) return rules();
  const open = args.restaurants.filter((r) => r.availabilityStatus === "OPEN" && !args.excluded.includes(r.id));
  const menu = args.menu.filter((m) => open.some((r) => r.id === m.restaurantId));
  const specs = mealSpecs(args.type, args.startsAt, args.endsAt);
  const c = args.counts;
  const basePrompt = [
    `Headcount: ${args.headcount}. Budget: ₹${args.budget} total (hard limit; aim for at most ₹${Math.floor(args.budget * 0.95)}).`,
    `Diet counts: veg ${c.veg}, non-veg ${c.nonveg}, jain ${c.jain}, vegan ${c.vegan}. Allergies: ${Object.entries(c.allergies).map(([a, n]) => `${a} ${n}`).join(", ") || "none"}.`,
    `Meals (use exactly these names and times):`,
    ...specs.map(
      (s) =>
        `- ${s.mealName} at ${new Date(args.startsAt.getTime() + s.offsetMin * 60_000).toISOString()}: at most ₹${Math.floor(args.budget * s.share)} (about ₹${Math.floor((args.budget * s.share) / Math.max(1, args.headcount))} a head), at most ${s.maxKitchens} kitchen(s)`,
    ),
    `Favourite kitchens (prefer): ${args.favourites.join(", ") || "none"}`,
    `OPEN kitchens' menu (id | kitchen | name | price | type | category | details):`,
    ...menu.map((m) => menuLine(m, open.find((r) => r.id === m.restaurantId))),
  ].join("\n");

  // Up to two tries: if the first plan fails our checks, Gemini gets the exact reason once.
  const deadline = Date.now() + 50_000;
  let feedback = "";
  let lastReason = "";
  for (let attempt = 1; attempt <= 2; attempt++) {
    const left = deadline - Date.now();
    if (left < 8_000) break;
    const res = await generateStructured({
      system: PLAN_SYSTEM,
      prompt: feedback ? `${basePrompt}\n\nYour previous plan was rejected: ${feedback}. Fix that and return a corrected plan.` : basePrompt,
      schema: MealPlanSchema.omit({ source: true, total: true, perHead: true }),
      timeoutMs: left,
    });
    if ("error" in res) {
      // keep the reason on the plan itself: the next request may land on another server instance
      const r = rules();
      return { ...r, warnings: [...r.warnings, `Gemini didn't answer (${res.error.replace(/\s+/g, " ").slice(0, 120)}); showing the rule-based plan.`] };
    }
    const checked = validatePlan({ ...res.data, total: 0, perHead: 0, source: "gemini" }, args);
    if (checked.ok) return checked.plan;
    lastReason = checked.reason;
    const over = /total ₹(\d+) is over/.exec(checked.reason);
    feedback = over ? `${checked.reason} — cut at least ₹${Number(over[1]) - Math.floor(args.budget * 0.95)} by choosing cheaper items or fewer sides` : checked.reason;
  }
  const r = rules();
  return { ...r, warnings: [...r.warnings, `The AI plan was rejected (${lastReason || "no time left to retry"}); showing the rule-based plan.`] };
}
