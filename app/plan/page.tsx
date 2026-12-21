import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PlanCalculator } from "@/components/plan-calculator";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { FINDINGS, FindingRow, SURVEY_NOTE } from "@/components/survey";
import { buildSeed } from "@/lib/store/seed";

/** Any fixed date: the seeded add-ons are the same every day, and a fixed date keeps the page prerenderable. */
const DEMO_EVENING = new Date("2026-12-21T06:00:00Z");

export const metadata: Metadata = {
  title: "Business plan · Campus Table",
  description: "How Campus Table makes money, why batching works for Swiggy, and what we still have to prove.",
};

const REVENUE = [
  {
    title: "Swiggy partner commission",
    who: "Paid by Swiggy",
    text: "A share of every batched order we bring. Each batch is one kitchen, one trip, one drop point at a known time, and it's an order most hostel students don't place today: an extra with the mess dinner.",
  },
  {
    title: "A small fee per add-on",
    who: "Paid by students",
    text: "A flat fee on each add-on, always below what the same student would pay in delivery fees ordering alone. Delivery fees were one of the two biggest annoyances in our survey.",
  },
  {
    title: "Event platform fee",
    who: "Paid by clubs and organisers",
    text: "A percentage of event catering orders, for the diet poll, the budget plan, the one-tap approval and the tracking. Events are large, planned orders: the demo hackathon budget is ₹40,000.",
  },
];

const FOR_SWIGGY = [
  { title: "Fewer trips per order", text: "Tonight's demo batch is 63 add-ons from 3 kitchens. That is 3 rider trips to one mess door, not 63 runs to a hostel gate." },
  { title: "Kitchens cook to count", text: "Exact counts reach each kitchen at 4:05 pm for a 7:00 pm pickup, so there is time to prep the exact amount." },
  { title: "A new daily order", text: "A ₹30–70 extra with the mess dinner is small but regular: one more order every evening, on top of what students already order." },
  { title: "Predictable event demand", text: "Organisers commit to counts, diets, times and a budget up front. Kitchens see the whole plan before the first drop." },
];

const OPEN = [
  { q: "Where should pickup be?", a: "7 of 13 people in our survey prefer the main gate, and only 1 picked a rack at the hostel or mess entrance. The drop point needs testing hostel by hostel." },
  { q: "Will hostel students use it?", a: "Only 3 of our 13 replies came from college hostels. We need a larger survey of hostel residents before a pilot." },
  { q: "What should the fee and commission be?", a: "Neither is set. The calculator above is an illustration to discuss, not a forecast." },
  { q: "Can we place real orders?", a: "The prototype runs on demo data. Our live check reached real nearby restaurants through Swiggy's Food MCP, but real ordering needs Swiggy's go-ahead." },
  { q: "Do organisers need this?", a: "8 of 13 have never organised event food. Of the 5 who have, the hardest part for 3 was counting veg, non-veg, Jain and allergies." },
];

export default function PlanPage() {
  const orders = buildSeed(DEMO_EVENING).topup_orders;
  const value = orders.reduce((s, o) => s + o.price * o.qty, 0);
  const avg = value / orders.length;

  return (
    <div className="min-h-dvh bg-card">
      <section aria-labelledby="plan-title" className="bg-maroon text-cream">
        <SiteHeader current="plan" />
        <div className="mx-auto max-w-7xl px-4 pb-20 pt-10 md:pb-28 md:pt-16">
          <h1 id="plan-title" className="poster max-w-4xl text-[2.6rem] leading-[0.95] sm:text-6xl lg:text-[4.5rem]">
            Many small orders, made into a few good ones.
          </h1>
          <p className="mt-6 max-w-2xl text-lg text-cream/85 md:text-xl">
            Campus Table batches mess add-ons and event meals into a few Swiggy orders per kitchen, delivered to one spot at a set time. Students pay less than ordering alone, kitchens cook to count, and Swiggy gets steady orders with fewer trips.
          </p>
        </div>
      </section>

      <main>
        <section aria-labelledby="problem-title" className="bg-stone">
          <div className="mx-auto grid max-w-7xl gap-10 px-4 py-20 md:grid-cols-[minmax(0,22rem)_1fr] md:gap-16 md:py-28">
            <div>
              <h2 id="problem-title" className="brush text-3xl md:text-4xl">
                The problem
              </h2>
              <p className="mt-4 text-ink-2">
                Mess food is fixed and often light on protein. Ordering alone means fees, waits and a walk to the gate. We asked students what they would do instead.
              </p>
              <p className="mt-4 text-sm text-ink-3">{SURVEY_NOTE}</p>
            </div>
            <ul>
              {FINDINGS.map((f) => (
                <FindingRow key={f.text} f={f} />
              ))}
            </ul>
          </div>
        </section>

        <section aria-labelledby="revenue-title" className="bg-white">
          <div className="mx-auto max-w-7xl px-4 py-20 md:py-28">
            <h2 id="revenue-title" className="brush text-3xl md:text-4xl">
              How we make money
            </h2>
            <p className="mt-4 max-w-2xl text-lg text-ink-2">Three revenue lines, one for each side of the table.</p>
            <ol className="mt-12 grid gap-10 md:grid-cols-3 md:gap-8">
              {REVENUE.map((r) => (
                <li key={r.title} className="border-t-2 border-ink pt-5">
                  <h3 className="font-display text-2xl">{r.title}</h3>
                  <p className="mt-1 text-sm font-semibold text-brand-700">{r.who}</p>
                  <p className="mt-3 text-[15px] leading-relaxed text-ink-2">{r.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section aria-labelledby="calc-title" className="bg-stone">
          <div className="mx-auto max-w-7xl px-4 py-20 md:py-28">
            <h2 id="calc-title" className="brush text-3xl md:text-4xl">
              One hostel, one evening
            </h2>
            <p className="mt-4 max-w-2xl text-lg text-ink-2">
              Worked from the demo evening at Hostel B. Fee and commission aren&apos;t decided, so move the sliders: this is an illustration, not a forecast.
            </p>
            <div className="mt-12">
              <PlanCalculator addOns={orders.length} avgValue={avg} />
            </div>
          </div>
        </section>

        <section aria-labelledby="swiggy-title" className="bg-maroon text-cream">
          <div className="mx-auto max-w-7xl px-4 py-20 md:py-28">
            <h2 id="swiggy-title" className="brush max-w-3xl text-3xl md:text-4xl">
              Why it works for Swiggy
            </h2>
            <ul className="mt-12 grid gap-x-10 gap-y-10 md:grid-cols-2">
              {FOR_SWIGGY.map((p) => (
                <li key={p.title} className="border-t border-cream/25 pt-5">
                  <h3 className="font-display text-xl text-brand-500">{p.title}</h3>
                  <p className="mt-2 max-w-xl text-cream/85">{p.text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section aria-labelledby="open-title" className="bg-white">
          <div className="mx-auto grid max-w-7xl gap-10 px-4 py-20 md:grid-cols-[minmax(0,22rem)_1fr] md:gap-16 md:py-28">
            <div>
              <h2 id="open-title" className="brush text-3xl md:text-4xl">
                What we still have to prove
              </h2>
              <p className="mt-4 text-ink-2">The survey also told us where we could be wrong.</p>
            </div>
            <dl>
              {OPEN.map((o) => (
                <div key={o.q} className="border-t border-ink/15 py-5">
                  <dt className="font-display text-lg">{o.q}</dt>
                  <dd className="mt-1 text-ink-2">{o.a}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section aria-label="Try the demo" className="bg-brand-500 text-ink">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-6 px-4 py-16">
            <p className="brush max-w-xl text-3xl md:text-4xl">See it run on a demo evening.</p>
            <div className="flex flex-wrap gap-3">
              <Link href="/#try" className="inline-flex h-12 items-center gap-2 rounded-xl bg-ink px-5 font-bold text-white hover:bg-ink-2">
                Try the demo <ArrowRight className="size-4" aria-hidden />
              </Link>
              <Link href="/built" className="inline-flex h-12 items-center rounded-xl bg-white px-5 font-bold text-ink hover:bg-cream">
                How it&apos;s built
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
