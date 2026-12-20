import "server-only";
import { parseDietAnswers, planEvent } from "@/lib/ai/planner";
import { aiAvailable, lastAiError } from "@/lib/ai/gemini";
import { buildSubOrders } from "@/lib/core/cutoff";
import { countDiets, scaleDiets, type DietCounts } from "@/lib/core/dietParse";
import { splitEventBudget } from "@/lib/core/eventBudget";
import { MealPlanSchema, type MealPlan } from "@/lib/core/eventPlan";
import type { Line } from "@/lib/core/splitOrders";
import { log, newId } from "@/lib/store";
import type { Batch, DB, EventRow, MealPlanRow } from "@/lib/store/types";
import { getAdapter } from "@/lib/swiggy";
import type { MenuItem } from "@/lib/swiggy/types";
import { addMinutes, now } from "@/lib/time";
import { HttpError } from "@/lib/state";

export const PLACE_BEFORE_MEAL_MIN = 60;

export function ownEvent(db: DB, eventId: string, organiserId: string): EventRow {
  const ev = db.events.find((e) => e.id === eventId);
  if (!ev || ev.organiser_id !== organiserId) throw new HttpError(404, "Event not found");
  return ev;
}

export function latestPlan(db: DB, eventId: string): MealPlanRow | null {
  return db.meal_plans.filter((p) => p.event_id === eventId).sort((a, b) => b.version - a.version)[0] ?? null;
}

export function eventCounts(db: DB, ev: EventRow): DietCounts {
  const rows = db.diet_poll_responses.filter((r) => r.event_id === ev.id);
  if (rows.length) return countDiets(rows);
  const prefs = db.saved_preferences.find((p) => p.organiser_id === ev.organiser_id);
  return scaleDiets(prefs?.saved_diets ?? { veg: ev.headcount }, ev.headcount);
}

async function openMenu() {
  const adapter = getAdapter();
  const addressId = (await adapter.getAddresses())[0]?.id ?? "";
  const restaurants = await adapter.searchRestaurants({ addressId });
  const menu: MenuItem[] = [];
  for (const r of restaurants.filter((x) => x.availabilityStatus === "OPEN")) menu.push(...(await adapter.getMenu({ addressId, restaurantId: r.id })));
  return { restaurants, menu };
}

/* ---------------------------------------------------------------- create */

export async function createEvent(
  db: DB,
  organiserId: string,
  input: { name: string; headcount: number; budget: number; startsAt: Date; endsAt: Date; dropLabel: string; type: "hackathon" | "club_meet"; templateOf?: string | null },
): Promise<EventRow> {
  const adapter = getAdapter();
  const address = await adapter.createAddress({ label: input.dropLabel, line: `${input.dropLabel}, JIIT Sector 62, Noida` });
  const ev: EventRow = {
    id: newId("evt"),
    organiser_id: organiserId,
    name: input.name,
    headcount: input.headcount,
    budget: input.budget,
    starts_at: input.startsAt.toISOString(),
    ends_at: input.endsAt.toISOString(),
    drop_label: input.dropLabel,
    drop_address_id: address.id,
    type: input.type,
    template_of: input.templateOf ?? null,
    poll_token: `poll_${newId("t").slice(2)}`,
  };
  db.events.push(ev);
  log(db, "event", `${ev.name}: ${ev.headcount} people · ₹${ev.budget}`, now());
  return ev;
}

/* ---------------------------------------------------------------- poll */

export async function submitPoll(db: DB, token: string, name: string, raw: string) {
  const ev = db.events.find((e) => e.poll_token === token);
  if (!ev) throw new HttpError(404, "This poll link is not valid");
  const { parsed } = await parseDietAnswers([raw]);
  db.diet_poll_responses.push({ id: newId("poll"), event_id: ev.id, respondent_name: name, raw_text: raw, parsed: parsed[0] });
  return { event: ev.name, parsed: parsed[0] };
}

/* ---------------------------------------------------------------- plan */

export async function generatePlan(db: DB, ev: EventRow, opts: { exclude?: string[] } = {}): Promise<MealPlanRow> {
  const { restaurants, menu } = await openMenu();
  const prev = latestPlan(db, ev.id);
  if (prev && prev.status !== "draft") throw new HttpError(409, "This plan is already approved — orders are scheduled");
  const prefs = db.saved_preferences.find((p) => p.organiser_id === ev.organiser_id);
  const prevExcluded = ((prev?.plan as { excluded?: string[] } | undefined)?.excluded ?? []) as string[];
  const excluded = [...new Set([...prevExcluded, ...(opts.exclude ?? [])])];
  const plan = await planEvent({
    headcount: ev.headcount,
    budget: ev.budget,
    startsAt: new Date(ev.starts_at),
    endsAt: new Date(ev.ends_at),
    type: ev.type,
    counts: eventCounts(db, ev),
    restaurants,
    menu,
    favourites: prefs?.favourite_restaurants ?? [],
    excluded,
  });
  const row: MealPlanRow = {
    id: newId("plan"),
    event_id: ev.id,
    version: (prev?.version ?? 0) + 1,
    plan: { ...plan, excluded },
    total: plan.total,
    per_head: plan.perHead,
    status: "draft",
  };
  db.meal_plans.push(row);
  log(db, "plan", `${ev.name}: plan v${row.version} · ₹${plan.total} (${plan.source})`, now());
  return row;
}

/**
 * The organiser's one-time approval is the explicit confirmation: it schedules every
 * meal's kitchen batches (placed by the backend ~60 min before each meal) with the
 * plan version they came from.
 */
export async function approvePlan(db: DB, ev: EventRow, planId: string, by: string) {
  const row = db.meal_plans.find((p) => p.id === planId && p.event_id === ev.id);
  if (!row) throw new HttpError(404, "Plan not found");
  if (row.status !== "draft") throw new HttpError(409, "Plan already approved");
  const plan = MealPlanSchema.parse(row.plan) as MealPlan;
  if (plan.total > ev.budget) throw new HttpError(409, "Plan is over budget");
  const adapter = getAdapter();
  if (!ev.drop_address_id) ev.drop_address_id = (await adapter.createAddress({ label: ev.drop_label, line: ev.drop_label })).id;

  for (const meal of plan.meals) {
    for (const k of meal.kitchens) {
      const batch: Batch = {
        id: newId("bat"),
        source: "event",
        source_id: row.id,
        label: meal.mealName,
        restaurant_id: k.restaurantId,
        restaurant_name: k.restaurantName,
        scheduled_place_at: addMinutes(new Date(meal.time), -PLACE_BEFORE_MEAL_MIN).toISOString(),
        status: "confirmed",
        shelf: null,
        confirmed_by: by,
        confirmed_at: now().toISOString(),
        plan_version: row.version,
      };
      const lines: Line[] = k.items.map((i, n) => ({ key: `${meal.mealName}:${i.menuItemId}:${i.dietTag}:${n}`, menuItemId: i.menuItemId, name: i.name, price: i.price, qty: i.qty }));
      const subs = await buildSubOrders(adapter, batch, ev.drop_address_id, lines);
      db.batches.push(batch);
      db.sub_orders.push(...subs);
    }
  }
  row.status = "approved";
  // remember diets + kitchens for "repeat last week"
  const counts = eventCounts(db, ev);
  const prefs = db.saved_preferences.find((p) => p.organiser_id === ev.organiser_id);
  const kitchens = [...new Set(plan.meals.flatMap((m) => m.kitchens.map((k) => k.restaurantId)))];
  const saved = { veg: counts.veg, nonveg: counts.nonveg, jain: counts.jain, vegan: counts.vegan };
  if (prefs) {
    prefs.favourite_restaurants = [...new Set([...kitchens, ...prefs.favourite_restaurants])].slice(0, 6);
    prefs.saved_diets = saved;
  } else db.saved_preferences.push({ organiser_id: ev.organiser_id, favourite_restaurants: kitchens, saved_diets: saved });
  log(db, "approve", `${ev.name}: plan v${row.version} approved → ${plan.meals.length} timed drops`, now());
}

/* ---------------------------------------------------------------- repeat last week */

export async function repeatLastClubMeet(db: DB, organiserId: string, headcount: number) {
  const last = db.events
    .filter((e) => e.organiser_id === organiserId && e.type === "club_meet")
    .sort((a, b) => b.starts_at.localeCompare(a.starts_at))[0];
  if (!last) throw new HttpError(404, "No previous club meet to repeat");
  const perHead = last.budget / last.headcount;
  const start = addMinutes(new Date(last.starts_at), 7 * 24 * 60);
  const dur = new Date(last.ends_at).getTime() - new Date(last.starts_at).getTime();
  const ev = await createEvent(db, organiserId, {
    name: last.name,
    headcount,
    budget: Math.round(perHead * headcount),
    startsAt: start,
    endsAt: new Date(start.getTime() + dur),
    dropLabel: last.drop_label,
    type: "club_meet",
    templateOf: last.id,
  });
  const plan = await generatePlan(db, ev);
  return { event: ev, plan };
}

/* ---------------------------------------------------------------- view */

const MEAL_STATUS = (subs: { status: string; swiggy_order_id: string | null }[], scheduledAt: string, nowIso: string) => {
  if (!subs.length) return "scheduled";
  if (subs.every((s) => s.status === "DELIVERED")) return "delivered";
  if (subs.some((s) => s.status === "PICKED_UP")) return "on the way";
  if (subs.some((s) => s.swiggy_order_id)) return "cooking";
  if (subs.some((s) => s.status === "failed")) return "needs attention";
  return new Date(scheduledAt) <= new Date(nowIso) ? "placing" : "scheduled";
};

export function organiserView(db: DB, organiserId: string) {
  const events = db.events
    .filter((e) => e.organiser_id === organiserId)
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
    .map((e) => {
      const plan = latestPlan(db, e.id);
      return { id: e.id, name: e.name, type: e.type, headcount: e.headcount, budget: e.budget, startsAt: e.starts_at, dropLabel: e.drop_label, planStatus: plan?.status ?? null, planTotal: plan?.total ?? null, replies: db.diet_poll_responses.filter((r) => r.event_id === e.id).length };
    });
  return { events, ai: aiAvailable(), aiError: lastAiError(), now: now().toISOString() };
}

export function eventView(db: DB, ev: EventRow) {
  const rows = db.diet_poll_responses.filter((r) => r.event_id === ev.id);
  const counts = eventCounts(db, ev);
  const planRow = latestPlan(db, ev.id);
  const plan = planRow ? (planRow.plan as MealPlan & { excluded?: string[] }) : null;
  const nowIso = now().toISOString();
  const batches = planRow ? db.batches.filter((b) => b.source === "event" && b.source_id === planRow.id) : [];
  const tracking = plan
    ? plan.meals.map((m) => {
        const mealBatches = batches.filter((b) => b.label === m.mealName);
        const subs = db.sub_orders.filter((s) => mealBatches.some((b) => b.id === s.batch_id));
        const scheduledAt = mealBatches[0]?.scheduled_place_at ?? addMinutes(new Date(m.time), -PLACE_BEFORE_MEAL_MIN).toISOString();
        return {
          mealName: m.mealName,
          time: m.time,
          scheduledAt,
          status: planRow!.status === "draft" ? "not approved" : MEAL_STATUS(subs, scheduledAt, nowIso),
          kitchens: mealBatches.map((b) => ({
            restaurantName: b.restaurant_name,
            subOrders: db.sub_orders
              .filter((s) => s.batch_id === b.id)
              .map((s) => ({ id: s.id, toPay: s.to_pay, status: s.status, swiggyOrderId: s.swiggy_order_id, etaText: s.eta_text, items: s.cart.map((c) => `${c.name} × ${c.quantity}`).join(", ") })),
          })),
        };
      })
    : [];
  return {
    event: {
      id: ev.id,
      name: ev.name,
      type: ev.type,
      headcount: ev.headcount,
      budget: ev.budget,
      startsAt: ev.starts_at,
      endsAt: ev.ends_at,
      dropLabel: ev.drop_label,
      pollToken: ev.poll_token,
      templateOf: ev.template_of,
    },
    poll: {
      replies: rows.length,
      counts,
      fromSaved: rows.length === 0,
      flagged: rows
        .filter((r) => (r.parsed?.confidence ?? 0) < 0.7)
        .map((r) => ({ id: r.id, name: r.respondent_name, raw: r.raw_text, diet: r.parsed?.diet ?? "veg", confidence: r.parsed?.confidence ?? 0 })),
      recent: rows.slice(-5).reverse().map((r) => ({ name: r.respondent_name, raw: r.raw_text, diet: r.parsed?.diet, allergies: r.parsed?.allergies ?? [] })),
    },
    budgetSplit: ev.type === "hackathon" ? splitEventBudget(ev.budget) : null,
    plan: planRow && plan ? { id: planRow.id, version: planRow.version, status: planRow.status, ...plan } : null,
    tracking,
    ai: aiAvailable(),
    aiError: lastAiError(),
    now: nowIso,
  };
}
