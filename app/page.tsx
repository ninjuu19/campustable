import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { LandingHero } from "@/components/landing-hero";
import { RoleSwitcher } from "@/components/role-switcher";
import { SiteFooter } from "@/components/site-header";
import { FINDINGS, FindingRow, SURVEY_NOTE } from "@/components/survey";
import { cn } from "@/components/ui";
import { buildSeed } from "@/lib/store/seed";

/** Any fixed date: the seeded add-ons are the same every day, and a fixed date keeps the page prerenderable. */
const DEMO_EVENING = new Date("2026-12-21T06:00:00Z");

/**
 * Landing page: who Campus Table is for (the three doors), how one evening runs,
 * why batching is cheaper, what students told us, and how it makes money (details on /plan).
 */

type Who = "Committee" | "Students" | "Campus Table" | "Kitchens" | "Swiggy" | "Mess door";

const EVENING: { time: string; who: Who; text: string }[] = [
  { time: "Afternoon", who: "Committee", text: "Posts tonight's mess menu and the order cutoff." },
  { time: "Until 4:00 pm", who: "Students", text: "Add a ₹30–70 extra to tonight's dinner. Each order gets a 4-digit pickup code." },
  { time: "4:00 pm", who: "Campus Table", text: "The slot closes. Add-ons become one batch per kitchen, split into Swiggy orders of ₹1,000 or less." },
  { time: "After 4:00 pm", who: "Committee", text: "Checks the batch and the total, then taps Confirm. Nothing is ordered before this." },
  { time: "4:05 pm", who: "Kitchens", text: "Get exact counts, so they cook to number." },
  { time: "7:00 pm", who: "Swiggy", text: "Orders are placed on the batch owner's account, cash on delivery." },
  { time: "7:50 pm", who: "Mess door", text: "Each kitchen's batch waits on its own rack shelf." },
  { time: "8:00 pm", who: "Students", text: "Show your code and take your extra in to dinner." },
];

const EVENT_STEPS = [
  { title: "Share a 10-second poll", text: "A link or QR. Veg, non-veg, Jain, vegan, plus any allergy. No sign-up.", demo: "118 of 120 replied" },
  { title: "Get a plan within budget", text: "Dinner, late snacks and breakfast from nearby kitchens, matched to every diet.", demo: "₹40,000 split across 3 meals" },
  { title: "Approve once", text: "One look at the dishes, counts and cost. Then each meal is ordered on time.", demo: "One approval" },
  { title: "Track every drop", text: "Each meal arrives at your drop point at its time, with live status.", demo: "3 timed drops" },
];

const PROMISES = [
  { title: "Cash on delivery", text: "No cards or UPI to set up." },
  { title: "Allergies taken seriously", text: "Dishes that mention or usually contain an allergen are left out, and every item says to confirm with the restaurant." },
  { title: "A person confirms first", text: "The mess committee or the organiser approves before any order is placed." },
  { title: "Live status", text: "Every order, from accepted to on the rack." },
];

const REVENUE = [
  { title: "Swiggy partner commission", text: "A share of each batched order. Batches give Swiggy a new everyday order (an extra with the mess dinner) and fewer rider trips per order. The rate isn't agreed with Swiggy yet." },
  { title: "A small fee per add-on", text: "A flat fee on each student add-on, kept below what a solo delivery would cost. The amount isn't set yet." },
  { title: "Event platform fee", text: "A percentage of event catering orders, for the poll, the plan and the tracking. The rate isn't set yet." },
];

/** Tonight's demo add-ons, grouped by kitchen, straight from the seed the demo runs on. */
function tonightsBatch() {
  const orders = buildSeed(DEMO_EVENING).topup_orders;
  const byKitchen = new Map<string, { count: number; value: number }>();
  for (const o of orders) {
    const k = byKitchen.get(o.restaurant_name) ?? { count: 0, value: 0 };
    k.count += 1;
    k.value += o.price * o.qty;
    byKitchen.set(o.restaurant_name, k);
  }
  const kitchens = [...byKitchen.entries()].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.count - a.count);
  return { total: orders.length, value: kitchens.reduce((s, k) => s + k.value, 0), kitchens };
}

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

export default function Home() {
  const batch = tonightsBatch();
  return (
    <div className="min-h-dvh bg-card">
      <LandingHero tally={batch} />

      <main>
        {/* how it works: one evening, then events */}
        <section aria-labelledby="how-title" className="bg-stone">
          <div className="mx-auto grid max-w-7xl gap-10 px-4 py-20 md:grid-cols-[minmax(0,22rem)_1fr] md:gap-16 md:py-28">
            <div className="md:sticky md:top-10 md:self-start">
              <h2 id="how-title" className="brush scroll-mt-6 text-3xl md:text-4xl">
                How it works
              </h2>
              <p className="mt-4 text-lg text-ink-2">
                One evening at Hostel B, from menu to plate. Students, the mess committee and the kitchens each do one small thing, at a set time.
              </p>
            </div>
            <ol className="relative">
              {EVENING.map((s) => (
                <li key={s.time + s.who} className="grid grid-cols-[7.25rem_1fr] gap-3 border-t border-ink/15 py-4 md:grid-cols-[9rem_8.5rem_1fr] md:gap-6">
                  <span className="whitespace-nowrap font-display text-base tabular-nums md:text-lg">{s.time}</span>
                  <span className="hidden md:block">
                    <WhoChip who={s.who} />
                  </span>
                  <span className="text-[15px] text-ink-2 md:text-base">
                    <span className="mb-1 block md:hidden">
                      <WhoChip who={s.who} />
                    </span>
                    {s.text}
                  </span>
                </li>
              ))}
            </ol>
          </div>

          <div className="mx-auto max-w-7xl px-4 pb-20 md:pb-28">
            <h3 className="brush text-2xl md:text-3xl">For an event, the same idea on your timetable</h3>
            <p className="mt-2 max-w-2xl text-ink-2">Numbers are from the demo: CodeSprint, a 24-hour hackathon for 120 people.</p>
            <ol className="mt-8 grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
              {EVENT_STEPS.map((s) => (
                <li key={s.title} className="border-t-2 border-ink pt-4">
                  <p className="font-display text-lg">{s.title}</p>
                  <p className="mt-1 text-[15px] text-ink-2">{s.text}</p>
                  <p className="mt-3 inline-block rounded-full bg-white px-3 py-1 text-sm font-semibold text-brand-700">{s.demo}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* the batch: why it's cheaper */}
        <section aria-labelledby="batch-title" className="bg-white">
          <div className="mx-auto max-w-7xl px-4 py-20 md:py-28">
            <h2 id="batch-title" className="brush max-w-3xl text-3xl md:text-4xl">
              {batch.total} add-ons, {batch.kitchens.length} kitchens, one drop point
            </h2>
            <p className="mt-4 max-w-2xl text-lg text-ink-2">
              Ordered alone, each add-on is its own delivery, fee and walk to the gate. Batched, each kitchen makes one trip to the mess door. This is tonight&apos;s demo batch, worth {inr(batch.value)}.
            </p>

            <div className="mt-12 grid gap-8 md:grid-cols-3">
              {batch.kitchens.map((k) => (
                <div key={k.name}>
                  <p className="flex items-baseline justify-between gap-3 border-b-2 border-ink pb-2">
                    <span className="font-display text-lg">{k.name}</span>
                    <span className="text-sm tabular-nums text-ink-3">
                      {k.count} add-ons · {inr(k.value)}
                    </span>
                  </p>
                  <span role="img" aria-label={`${k.count} add-ons`} className="mt-4 flex flex-wrap gap-1.5">
                    {Array.from({ length: k.count }, (_, i) => (
                      <span key={i} className="size-4 rounded-full bg-brand-500" />
                    ))}
                  </span>
                  <p className="mt-4 text-sm font-semibold text-ink-2">
                    One trip · {Math.ceil(k.value / 1000)} Swiggy {Math.ceil(k.value / 1000) === 1 ? "order" : "orders"} of ₹1,000 or less
                  </p>
                </div>
              ))}
            </div>

            <ul className="mt-16 grid gap-x-10 gap-y-6 border-t border-ink/15 pt-8 sm:grid-cols-2 lg:grid-cols-4">
              {PROMISES.map((p) => (
                <li key={p.title}>
                  <p className="font-display text-base">{p.title}</p>
                  <p className="mt-1 text-[15px] text-ink-2">{p.text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* evidence */}
        <section aria-labelledby="survey-title" className="bg-maroon text-cream">
          <div className="mx-auto grid max-w-7xl gap-10 px-4 py-20 md:grid-cols-[minmax(0,22rem)_1fr] md:gap-16 md:py-28">
            <div>
              <h2 id="survey-title" className="brush text-3xl md:text-4xl">
                What students told us
              </h2>
              <p className="mt-4 text-cream/75">{SURVEY_NOTE}</p>
            </div>
            <ul>
              {FINDINGS.slice(0, 3).map((f) => (
                <FindingRow key={f.text} f={f} tone="light" />
              ))}
            </ul>
          </div>
        </section>

        {/* business model teaser */}
        <section aria-labelledby="money-title" className="bg-brand-500 text-ink">
          <div className="mx-auto max-w-7xl px-4 py-20 md:py-24">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <h2 id="money-title" className="brush max-w-2xl text-3xl md:text-4xl">
                How Campus Table makes money
              </h2>
              <Link href="/plan" className="inline-flex h-12 items-center gap-2 rounded-xl bg-ink px-5 font-bold text-white hover:bg-ink-2">
                Read the business plan <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
            <ul className="mt-10 grid gap-8 md:grid-cols-3">
              {REVENUE.map((r) => (
                <li key={r.title} className="border-t-2 border-ink pt-4">
                  <p className="font-display text-lg">{r.title}</p>
                  <p className="mt-2 text-[15px] text-ink">{r.text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="try" aria-labelledby="roles-title" className="bg-white">
          <div className="mx-auto max-w-7xl px-4 py-20">
            <h2 id="roles-title" className="brush text-3xl md:text-4xl">
              Try it now
            </h2>
            <p className="mt-2 text-ink-2">This is a live demo with sample data. Nothing is really ordered. Pick who you are:</p>
            <div className="mt-6">
              <RoleSwitcher />
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

const WHO_STYLE: Record<Who, string> = {
  Committee: "bg-brand-500 text-ink",
  Students: "bg-ink text-white",
  "Campus Table": "bg-white text-ink ring-1 ring-ink/20",
  Kitchens: "bg-white text-ink ring-1 ring-ink/20",
  Swiggy: "bg-white text-ink ring-1 ring-ink/20",
  "Mess door": "bg-white text-ink ring-1 ring-ink/20",
};

function WhoChip({ who }: { who: Who }) {
  return <span className={cn("inline-block rounded-full px-2.5 py-0.5 text-xs font-bold", WHO_STYLE[who])}>{who}</span>;
}
