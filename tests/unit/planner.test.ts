import { describe, expect, it } from "vitest";
import { countDiets, parseDietRule, scaleDiets } from "@/lib/core/dietParse";
import { planEventRules, sanitize, validatePlan } from "@/lib/core/eventPlan";
import { buildSeed } from "@/lib/store/seed";
import { DEMO_MENU, DEMO_RESTAURANTS } from "@/lib/swiggy/demo";
import { istAt } from "@/lib/time";

const restaurants = DEMO_RESTAURANTS.map((r) => ({ ...r }));

describe("diet poll parser (rules)", () => {
  it.each([
    ["veg but i eat eggs", "veg", [], "eats eggs"],
    ["jain, no onion garlic pls", "jain", [], ""],
    ["allergic to peanuts!!", "veg", ["peanut"], ""],
    ["non veg (chicken ok, no beef)", "nonveg", [], "no beef"],
    ["pure veg, peanut allergy", "veg", ["peanut"], ""],
  ])("%s", (raw, diet, allergies, notes) => {
    const p = parseDietRule(raw);
    expect(p.diet).toBe(diet);
    expect(p.allergies).toEqual(allergies);
    expect(p.notes).toBe(notes);
  });
  it("flags vague answers", () => {
    expect(parseDietRule("anything is fine").confidence).toBeLessThan(0.7);
    expect(parseDietRule("nv").confidence).toBeLessThan(0.7);
    expect(parseDietRule("Vegetarian").confidence).toBeGreaterThan(0.9);
  });
  it("scales saved diets to a new headcount", () => {
    const s = scaleDiets({ veg: 14, nonveg: 9, jain: 2 }, 25);
    expect(s.veg + s.nonveg + s.jain + s.vegan).toBe(25);
  });
});

describe("event planner (rules) for CodeSprint", () => {
  const seed = buildSeed(istAt("2026-12-21", "12:00"));
  const ev = seed.events.find((e) => e.id === "evt_codesprint")!;
  const counts = countDiets(seed.diet_poll_responses);
  const plan = planEventRules({
    headcount: ev.headcount,
    budget: ev.budget,
    startsAt: new Date(ev.starts_at),
    endsAt: new Date(ev.ends_at),
    type: "hackathon",
    counts,
    restaurants,
    menu: DEMO_MENU,
    favourites: [],
    excluded: [],
  });

  it("uses the poll counts Veg 68 · Non-veg 42 · Jain 8 · Peanut 3", () => {
    expect([counts.veg, counts.nonveg, counts.jain, counts.allergies.peanut]).toEqual([68, 42, 8, 3]);
  });
  it("makes a timed 3-meal plan within budget with ≤2 kitchens per meal", () => {
    expect(plan.meals.map((m) => m.mealName)).toEqual(["Dinner", "Late snacks", "Breakfast"]);
    expect(plan.total).toBeLessThanOrEqual(ev.budget);
    for (const m of plan.meals) expect(m.kitchens.length).toBeLessThanOrEqual(2);
    expect(plan.perHead).toBe(Math.round(plan.total / 120));
  });
  it("covers every diet group in every meal, with Jain items separate", () => {
    for (const m of plan.meals) {
      for (const [g, n] of [["veg", 68], ["nonveg", 42], ["jain", 8]] as const) {
        const max = Math.max(0, ...m.kitchens.flatMap((k) => k.items.filter((i) => i.dietTag === g).map((i) => i.qty)));
        expect(max, `${m.mealName} ${g}`).toBe(n);
      }
    }
  });
  it("applies the allergy rule: no peanut dishes, warnings shown, nothing called peanut-free", () => {
    const names = plan.meals.flatMap((m) => m.kitchens.flatMap((k) => k.items.map((i) => i.name)));
    expect(names.some((n) => /peanut/i.test(n))).toBe(false);
    expect(plan.warnings.some((w) => /peanut allergy/.test(w) && /confirm with the restaurant/.test(w))).toBe(true);
    expect(plan.meals.every((m) => m.kitchens.every((k) => k.items.every((i) => i.confirmWithRestaurant)))).toBe(true);
    expect(JSON.stringify(plan)).not.toMatch(/peanut-free|allergen-free/i);
  });
  it("counts ≤₹1000 sub-orders per kitchen", () => {
    for (const k of plan.meals.flatMap((m) => m.kitchens)) expect(k.subOrders).toBeGreaterThanOrEqual(Math.ceil(k.subtotal / 940));
  });
  it("rejects an invented or over-budget plan", () => {
    const bad = structuredClone(plan);
    bad.meals[0].kitchens[0].items[0].menuItemId = "mi_made_up";
    expect(validatePlan(bad, { budget: ev.budget, headcount: 120, counts, restaurants, menu: DEMO_MENU }).ok).toBe(false);
    expect(validatePlan(plan, { budget: 100, headcount: 120, counts, restaurants, menu: DEMO_MENU }).ok).toBe(false);
    expect(validatePlan(plan, { budget: ev.budget, headcount: 120, counts, restaurants, menu: DEMO_MENU }).ok).toBe(true);
  });
  it("never lets text claim allergen-free", () => {
    expect(sanitize("Totally peanut-free and nut free!")).not.toMatch(/peanut-free|nut free/i);
  });
});

describe("allergen heuristics", () => {
  it("treats dishes that commonly contain peanuts as peanut dishes, even if the menu text doesn't say so", async () => {
    const { mentionsAllergen } = await import("@/lib/core/eventPlan");
    expect(mentionsAllergen({ name: "Indori Poha", description: "With sev and pomegranate" }, "peanut")).toBe(true);
    expect(mentionsAllergen({ name: "Sabudana Khichdi", description: "" }, "peanut")).toBe(true);
    expect(mentionsAllergen({ name: "Aloo Paratha with Curd", description: "" }, "peanut")).toBe(false);
    expect(mentionsAllergen({ name: "Paneer Korma", description: "" }, "tree nut")).toBe(true);
  });
});
