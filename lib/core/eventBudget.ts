import { ORDER_CAP, SPLIT_BUFFER } from "@/lib/swiggy/types";

export type MealShare = { mealName: string; share: number; kitchens: number };

export const DEFAULT_HACKATHON_SHARES: MealShare[] = [
  { mealName: "Dinner", share: 0.45, kitchens: 2 },
  { mealName: "Late snacks", share: 0.2, kitchens: 1 },
  { mealName: "Breakfast", share: 0.35, kitchens: 1 },
];

export type MealBudget = MealShare & { budget: number; perKitchen: number; subOrders: number };

/**
 * Split an event budget across meals, then estimate how many ≤₹1000 sub-orders each
 * meal becomes (per kitchen, with the same tax/fee buffer the splitter uses).
 */
export function splitEventBudget(total: number, shares: MealShare[] = DEFAULT_HACKATHON_SHARES): MealBudget[] {
  const sum = shares.reduce((a, s) => a + s.share, 0);
  if (Math.abs(sum - 1) > 0.001) throw new Error("Meal shares must add up to 100%");
  if (total <= 0) throw new Error("Budget must be positive");
  let allocated = 0;
  return shares.map((s, i) => {
    const budget = i === shares.length - 1 ? total - allocated : Math.floor(total * s.share);
    allocated += budget;
    const perKitchen = budget / s.kitchens;
    const subOrders = s.kitchens * Math.ceil(perKitchen / (ORDER_CAP - SPLIT_BUFFER));
    return { ...s, budget, perKitchen, subOrders };
  });
}
