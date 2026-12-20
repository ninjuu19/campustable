import { ArrowRight, Bot, Building2, MonitorSmartphone, Server, Truck } from "lucide-react";
import { Wordmark } from "@/components/app-shell";
import { ChaiGlass, Handi, Sparkle, Thali } from "@/components/food-art";
import { KitchenRow, type KitchenCard } from "@/components/kitchen-row";
import { LandingHero } from "@/components/landing-hero";
import { RoleSwitcher } from "@/components/role-switcher";
import { DEMO_RESTAURANTS } from "@/lib/swiggy/demo";

const STEPS = [
  { icon: MonitorSmartphone, title: "Web app", text: "Students and organisers say what they need." },
  { icon: Server, title: "Our backend", text: "Cutoffs, batching, ₹1,000 splits, idempotent placing." },
  { icon: Bot, title: "AI planner", text: "Gemini picks real menu items within budget and diets." },
  { icon: Building2, title: "Swiggy MCP", text: "Search, cart, coupons, place and track, all server-side." },
  { icon: Truck, title: "Swiggy network", text: "Kitchens cook to count; one drop point." },
];

const TOOLS: [string, string][] = [
  ["Restaurants delivering to the hostel / lab gate", "search_restaurants"],
  ["Real dishes and prices", "get_restaurant_menu · search_menu"],
  ["Build each kitchen's order", "update_food_cart · get_food_cart · flush_food_cart"],
  ["Best cash-on-delivery offer", "fetch_food_coupons · apply_food_coupon"],
  ["Mess door / lab gate as drop point", "get_addresses · create_address"],
  ["Place & follow live", "place_food_order · track_food_order · get_food_orders"],
];

const kitchens: KitchenCard[] = [...DEMO_RESTAURANTS]
  .sort((a, b) => Number(b.availabilityStatus === "OPEN") - Number(a.availabilityStatus === "OPEN"))
  .map((r) => ({
    id: r.id,
    name: r.name,
    cuisines: r.cuisines,
    open: r.availabilityStatus === "OPEN",
    mins: r.deliveryTimeMins ?? 30,
    minOrder: r.minOrder,
    veg: r.tags.includes("veg"),
    nonveg: r.tags.includes("nonveg") || r.tags.includes("egg"),
  }));

export default function Home() {
  return (
    <div className="min-h-dvh bg-card">
      <LandingHero />

      <main>
        <KitchenRow kitchens={kitchens} />

        {/* two flows, big panels */}
        <section aria-labelledby="flows-title" className="mx-auto max-w-7xl px-4 pt-14">
          <h2 id="flows-title" className="font-display text-3xl font-extrabold md:text-4xl">
            Two ways to eat together
          </h2>
          <div className="mt-6 grid gap-5 md:grid-cols-2">
            <FlowPanel
              bg="#ffd9b0"
              art={<Thali className="absolute -bottom-16 -right-8 w-48 sm:-bottom-10 sm:w-56 md:w-64" />}
              extra={<ChaiGlass className="absolute right-[42%] top-6 hidden w-12 rotate-[-8deg] sm:block" />}
              tag="Students · daily"
              title="Mess Top-Up"
              text="Reads tonight's mess menu, suggests the missing protein or shake (₹30–70), takes pre-orders until 4 pm and delivers one batch per kitchen to a rack at the mess door."
              foot="Pickup with a 4-digit code"
            />
            <FlowPanel
              bg="#cfe9d6"
              art={<Handi className="absolute -bottom-12 -right-4 w-44 sm:-bottom-10 sm:w-56 md:w-64" />}
              extra={<Sparkle className="absolute right-[40%] top-8 w-4" />}
              tag="Clubs & hackathons · weekly"
              title="Event Planner"
              text="Headcount, budget, time window and drop point. A 10-second diet poll, an AI-built timed multi-kitchen plan, and every order tracked on one screen."
              foot="“Repeat last week for 25”"
            />
          </div>
        </section>

        <section aria-labelledby="roles-title" className="mx-auto max-w-7xl px-4 pt-14">
          <h2 id="roles-title" className="font-display text-3xl font-extrabold md:text-4xl">
            Try the demo as…
          </h2>
          <p className="mt-2 text-ink-2">Every role runs on the same shared demo. Ops can move the clock and reset it.</p>
          <div className="mt-6">
            <RoleSwitcher />
          </div>
        </section>

        <section aria-labelledby="how-title" className="mx-auto max-w-7xl px-4 pt-16">
          <h2 id="how-title" className="font-display text-3xl font-extrabold md:text-4xl">
            How it works
          </h2>
          <ol className="mt-8 grid gap-6 md:grid-cols-5">
            {STEPS.map(({ icon: Icon, title, text }, i) => (
              <li key={title} className="relative">
                <div className="flex items-center gap-3">
                  <span className="tnum grid size-9 place-items-center rounded-full bg-ink text-sm font-bold text-white">{i + 1}</span>
                  <Icon className="size-5 text-ink-2" aria-hidden />
                  {i < STEPS.length - 1 && <span aria-hidden className="hidden h-px flex-1 bg-line md:block" />}
                </div>
                <p className="mt-3 font-display text-lg font-bold">{title}</p>
                <p className="mt-1 text-[15px] text-ink-3">{text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="tools-title" className="mx-auto max-w-7xl px-4 py-16">
          <h2 id="tools-title" className="font-display text-3xl font-extrabold md:text-4xl">
            Built on Swiggy&apos;s Food MCP
          </h2>
          <div className="mt-6 overflow-hidden rounded-xl border border-line">
            <table className="w-full text-left text-sm">
              <thead className="bg-paper text-ink-2">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">What the app does</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Food MCP tools</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {TOOLS.map(([f, t]) => (
                  <tr key={f}>
                    <td className="px-4 py-3">{f}</td>
                    <td className="px-4 py-3 font-mono text-[13px] text-ink-2">{t}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="mt-6 grid gap-4 md:grid-cols-3">
            {[
              ["₹1,000 cap per order", "Every kitchen batch is bin-packed into the fewest sub-orders under the cap."],
              ["Explicit confirmation", "The committee or organiser taps Confirm before anything is placed."],
              ["No duplicates", "Each sub-order has an idempotency key; after a 5xx we check orders before retrying."],
            ].map(([t, d]) => (
              <li key={t} className="rounded-xl bg-paper p-5">
                <p className="font-display text-lg font-bold">{t}</p>
                <p className="mt-1 text-[15px] text-ink-2">{d}</p>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="bg-ink text-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-12 md:flex-row md:items-center md:justify-between">
          <div className="[&_a]:text-white">
            <Wordmark />
          </div>
          <p className="max-w-md text-sm text-white/75">
            Swiggy Campus Table is a student prototype for Food for Thought 2.0. Not affiliated with or endorsed by Swiggy.
          </p>
        </div>
      </footer>
    </div>
  );
}

function FlowPanel({ bg, art, extra, tag, title, text, foot }: { bg: string; art: React.ReactNode; extra?: React.ReactNode; tag: string; title: string; text: string; foot: string }) {
  return (
    <article className="relative isolate min-h-[300px] overflow-hidden rounded-2xl p-6 max-sm:pb-48 md:p-8" style={{ background: bg }}>
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        {art}
        {extra}
      </div>
      <p className="text-sm font-semibold text-ink-2">{tag}</p>
      <h3 className="mt-1 font-display text-3xl font-extrabold">{title}</h3>
      <p className="mt-3 text-[15px] text-ink-2 sm:max-w-[58%]">{text}</p>
      <p className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold">
        {foot} <ArrowRight className="size-4" aria-hidden />
      </p>
    </article>
  );
}
