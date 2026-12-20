import { ArrowLeft, Bot, Building2, MonitorSmartphone, Server, Truck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Wordmark } from "@/components/app-shell";

export const metadata: Metadata = { title: "How it's built · Swiggy Campus Table" };

/** For judges and developers: architecture, the Swiggy Food MCP tools used, and the safety rules. */
const STEPS = [
  { icon: MonitorSmartphone, title: "Web app", text: "Next.js on Vercel. Students and organisers say what they need." },
  { icon: Server, title: "Our backend", text: "Cutoffs, batching, ₹1,000 splits and idempotent placing, with state in Firestore." },
  { icon: Bot, title: "AI planner", text: "Gemini picks real menu items within budget and diets; every plan is re-checked." },
  { icon: Building2, title: "Swiggy Food MCP", text: "Search, cart, coupons, place and track, all server-side over OAuth 2.1 + PKCE." },
  { icon: Truck, title: "Swiggy network", text: "Kitchens cook to count; one drop point per batch." },
];

const TOOLS: [string, string][] = [
  ["Restaurants delivering to the hostel / lab gate", "search_restaurants"],
  ["Real dishes and prices", "get_restaurant_menu · search_menu"],
  ["Build each kitchen's order", "update_food_cart · get_food_cart · flush_food_cart"],
  ["Best cash-on-delivery offer", "fetch_food_coupons · apply_food_coupon"],
  ["Mess door / lab gate as drop point", "get_addresses"],
  ["Place & follow live", "place_food_order · track_food_order · get_food_orders"],
];

const RULES: [string, string][] = [
  ["₹1,000 cap per order", "Every kitchen batch is bin-packed into the fewest sub-orders under the cap, then re-checked against Swiggy's own to_pay before placing."],
  ["One restaurant per cart", "Each sub-order is a single kitchen's cart, flushed and rebuilt before it is placed."],
  ["Cash on delivery only", "Online-only coupons are filtered out; payment is always Cash."],
  ["Explicit confirmation", "The committee or organiser taps Confirm before anything is placed. Real orders also need a server switch (SWIGGY_ALLOW_REAL_ORDERS)."],
  ["No duplicate orders", "place_food_order isn't idempotent, so each sub-order is claimed atomically and, after a timeout or 5xx, we check get_food_orders before any retry."],
  ["Gentle tracking", "Order status is polled at most every 10 seconds."],
  ["Allergy safety", "Dishes that mention or usually contain an allergen are dropped, nothing is ever called allergen-free, and every plan says to confirm with the restaurant."],
];

const AI: [string, string][] = [
  ["Structured output", "Gemini returns JSON that must match a schema, then every dish, price and kitchen is checked against the real menu."],
  ["Hard checks", "Open kitchens only, at most 2 per meal, every diet group fed, no allergens, total under budget."],
  ["One repair round", "If a plan fails a check, Gemini gets the exact reason once; otherwise the rule-based planner takes over."],
  ["Resilient", "Quota or overload on one model falls back to a lighter free model; thinking is kept low so plans arrive in seconds."],
];

export default function Built() {
  return (
    <div className="min-h-dvh bg-card">
      <header className="border-b border-line">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4">
          <Wordmark />
          <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-2 hover:text-ink">
            <ArrowLeft className="size-4" aria-hidden /> Back to the app
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-12">
        <h1 className="font-display text-4xl font-extrabold md:text-5xl">How it&apos;s built</h1>
        <p className="mt-3 max-w-2xl text-lg text-ink-2">For judges and developers: the architecture, the Swiggy Food MCP tools behind every screen, and the rules the app never breaks.</p>

        <section aria-labelledby="arch" className="mt-12">
          <h2 id="arch" className="font-display text-2xl font-extrabold md:text-3xl">Architecture</h2>
          <ol className="mt-6 grid gap-6 md:grid-cols-5">
            {STEPS.map(({ icon: Icon, title, text }, i) => (
              <li key={title}>
                <div className="flex items-center gap-3">
                  <span className="tnum grid size-9 place-items-center rounded-full bg-ink text-sm font-bold text-white">{i + 1}</span>
                  <Icon className="size-5 text-ink-2" aria-hidden />
                </div>
                <p className="mt-3 font-display text-lg font-bold">{title}</p>
                <p className="mt-1 text-[15px] text-ink-3">{text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="tools" className="mt-14">
          <h2 id="tools" className="font-display text-2xl font-extrabold md:text-3xl">Swiggy Food MCP tools used</h2>
          <div className="mt-6 overflow-x-auto rounded-xl border border-line">
            <table className="w-full min-w-[560px] text-left text-sm">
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
        </section>

        <section aria-labelledby="rules" className="mt-14">
          <h2 id="rules" className="font-display text-2xl font-extrabold md:text-3xl">Rules the app never breaks</h2>
          <ul className="mt-6 grid gap-4 md:grid-cols-2">
            {RULES.map(([t, d]) => (
              <li key={t} className="rounded-xl bg-paper p-5">
                <p className="font-display text-lg font-bold">{t}</p>
                <p className="mt-1 text-[15px] text-ink-2">{d}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="ai" className="mt-14">
          <h2 id="ai" className="font-display text-2xl font-extrabold md:text-3xl">AI planner, kept honest</h2>
          <ul className="mt-6 grid gap-4 md:grid-cols-2">
            {AI.map(([t, d]) => (
              <li key={t} className="rounded-xl border border-line p-5">
                <p className="font-display text-lg font-bold">{t}</p>
                <p className="mt-1 text-[15px] text-ink-2">{d}</p>
              </li>
            ))}
          </ul>
        </section>

        <p className="mt-14 text-[15px] text-ink-2">
          Code and full README:{" "}
          <a href="https://github.com/ninjuu19/campustable" className="font-semibold text-ink underline underline-offset-4">github.com/ninjuu19/campustable</a>
        </p>
      </main>
    </div>
  );
}
