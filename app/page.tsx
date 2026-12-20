import { ArrowRight, Banknote, BellRing, CheckCheck, ClipboardList, KeyRound, Megaphone, ShieldAlert, Sparkles, Truck, UtensilsCrossed } from "lucide-react";
import Link from "next/link";
import { Wordmark } from "@/components/app-shell";
import { KitchenRow, type KitchenCard } from "@/components/kitchen-row";
import { LandingHero } from "@/components/landing-hero";
import { FoodPhoto, type Dish } from "@/components/food-photo";
import { Splash } from "@/components/splash";
import { RoleLink } from "@/components/role-link";
import { RoleSwitcher } from "@/components/role-switcher";
import { DEMO_RESTAURANTS } from "@/lib/swiggy/demo";

/** Landing page for the people who use the app: students and event organisers. Tech details live on /built. */
const STUDENT_STEPS = [
  { icon: UtensilsCrossed, title: "See tonight's mess menu", text: "Add an extra you'd actually eat (paneer tikka, egg curry, a lassi) for ₹30–70, any time before 4 pm." },
  { icon: Truck, title: "One delivery for everyone", text: "Your order goes in with the whole hostel's, so each kitchen makes one trip to the mess door." },
  { icon: KeyRound, title: "Pick it up with your code", text: "Your food waits on a rack shelf by 7:50 pm. Show your 4-digit code and take it to dinner." },
];

const ORGANISER_STEPS = [
  { icon: Megaphone, title: "Share a 10-second poll", text: "Send the link or QR. Attendees tap veg, non-veg or Jain and mention any allergy. No sign-up needed." },
  { icon: Sparkles, title: "Get a meal plan that fits", text: "Dinner, late snacks and breakfast from nearby kitchens, matched to every diet and inside your budget." },
  { icon: ClipboardList, title: "Approve once, then relax", text: "Each meal is ordered on time to your drop point, and you watch every delivery from one screen." },
];

const WHY = [
  { icon: Banknote, title: "Cash on delivery", text: "No cards or UPI to set up. Pay when the food arrives." },
  { icon: ShieldAlert, title: "Allergies taken seriously", text: "Dishes that mention or usually contain an allergen are left out, and you're always reminded to confirm with the restaurant." },
  { icon: CheckCheck, title: "Nothing ordered without your OK", text: "The mess committee or the organiser confirms before a single order is placed." },
  { icon: BellRing, title: "Always know where it is", text: "Live status for every order, from accepted to on the rack." },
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
        <div className="bg-stone">
          {/* big scroll moment, like a menu shouting at you */}
          <section aria-label="Hungry?" className="relative isolate overflow-hidden px-4 pb-12 pt-14 text-center md:pb-16 md:pt-20">
            <Splash kind="asterisk" className="pointer-events-none absolute -z-10 hidden w-28 md:block md:right-[6%] md:top-4 md:w-36" />
            <p className="brush scroll-grow mx-auto text-[21vw] leading-none text-brand-500 md:text-[15rem]">Hungry?</p>
            <p className="mx-auto mt-4 max-w-xl text-lg text-ink/85 md:text-xl">
              Order by 4 pm, eat at 8. Or feed 120 people through a 24-hour hackathon. Nearby kitchens cook to count and deliver to one spot.
            </p>
          </section>
          <KitchenRow kitchens={kitchens} />
        </div>

        <div className="bg-white">
        <section aria-labelledby="flows-title" className="mx-auto max-w-7xl px-4 pt-16">
          <h2 id="flows-title" className="brush text-3xl md:text-4xl">
            Two ways to eat together
          </h2>
          <div className="mt-6 grid gap-5 md:grid-cols-2">
            <FlowPanel
              role="student"
              href="/student"
              tag="For students · every day"
              title="Mess Top-Up"
              text="Mess dinner light on protein again? Add a ₹30–70 extra before 4 pm. It comes with everyone else's to the mess door, and you collect it with a 4-digit code."
              cta="Add to tonight's dinner"
              dish="ramen"
            />
            <FlowPanel
              role="organiser"
              href="/organiser"
              tag="For clubs & hackathons"
              title="Event Planner"
              text="Feeding 25 at a club meet or 120 through a 24-hour hackathon? Poll diets in seconds, get a timed meal plan within budget, approve once, track it all."
              cta="Plan an event"
              dish="pizza"
            />
          </div>
        </section>

        <section aria-labelledby="how-title" className="mx-auto max-w-7xl px-4 pt-16">
          <h2 id="how-title" className="scroll-mt-6 brush text-3xl md:text-4xl">
            How it works
          </h2>
          <div className="mt-8 grid gap-10 lg:grid-cols-2">
            <Steps label="If you're a student" steps={STUDENT_STEPS} />
            <Steps label="If you're organising an event" steps={ORGANISER_STEPS} />
          </div>
        </section>

        <div className="h-16" />
        </div>

        <div className="relative isolate overflow-hidden bg-stone text-ink">
        <section aria-labelledby="why-title" className="mx-auto max-w-7xl px-4 py-16">
          <h2 id="why-title" className="brush text-3xl md:text-4xl">
            Why it&apos;s easy
          </h2>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {WHY.map(({ icon: Icon, title, text }) => (
              <li key={title} className="rounded-2xl border border-ink/10 bg-white p-5">
                <Icon className="size-6 text-brand-500" aria-hidden />
                <p className="mt-3 font-display text-lg text-ink">{title}</p>
                <p className="mt-1 text-[15px] text-ink/75">{text}</p>
              </li>
            ))}
          </ul>
        </section>
        </div>

        <div className="bg-white">
        <section aria-labelledby="roles-title" className="mx-auto max-w-7xl px-4 py-16">
          <h2 id="roles-title" className="brush text-3xl md:text-4xl">
            Try it now
          </h2>
          <p className="mt-2 text-ink-2">This is a live demo with sample data. Nothing is really ordered. Pick who you are:</p>
          <div className="mt-6">
            <RoleSwitcher />
          </div>
        </section>
        </div>
      </main>

      <footer className="bg-ink text-white">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 md:grid-cols-[1fr_auto] md:items-start">
          <div className="space-y-3">
            <div className="[&_a]:text-white">
              <Wordmark />
            </div>
            <p className="max-w-md text-sm text-white/75">
              Swiggy Campus Table is a student prototype for Food for Thought 2.0. Not affiliated with or endorsed by Swiggy.
            </p>
          </div>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold">
            <Link href="/built" className="text-white/90 hover:text-white">How it&apos;s built</Link>
            <Link href="/login" className="text-white/90 hover:text-white">Sign in</Link>
            <a href="https://github.com/ninjuu19/campustable" className="text-white/90 hover:text-white">GitHub</a>
          </nav>
        </div>
      </footer>
    </div>
  );
}

function Steps({ label, steps }: { label: string; steps: { icon: React.ComponentType<{ className?: string }>; title: string; text: string }[] }) {
  return (
    <div>
      <p className="text-sm font-semibold uppercase tracking-wide text-ink-3">{label}</p>
      <ol className="mt-4 space-y-5">
        {steps.map(({ icon: Icon, title, text }, i) => (
          <li key={title} className="flex gap-4">
            <span className="font-display grid size-10 shrink-0 place-items-center rounded-full bg-brand-500 text-lg text-ink">{i + 1}</span>
            <div>
              <p className="flex items-center gap-2 font-display text-lg font-bold">
                <Icon className="size-4 text-ink-2" aria-hidden /> {title}
              </p>
              <p className="mt-1 text-[15px] text-ink-2">{text}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

function FlowPanel({ role, href, tag, title, text, cta, dish }: { role: string; href: string; tag: string; title: string; text: string; cta: string; dish: Dish }) {
  return (
    <RoleLink role={role} href={href} label={`${title}: ${cta}`} className="group block w-full overflow-hidden rounded-3xl bg-ink text-white">
      <span className="relative block aspect-[16/8] overflow-hidden">
        <FoodPhoto dish={dish} sizes="(min-width: 768px) 600px, 100vw" className="absolute inset-0 rounded-none shadow-none transition-transform duration-500 group-hover:scale-105" />
      </span>
      <span className="block p-6 md:p-8">
      <span className="block text-sm font-semibold text-white/70">{tag}</span>
      <span className="brush mt-1 block text-3xl text-brand-500 md:text-4xl">{title}</span>
      <span className="mt-3 block max-w-xl text-[15px] text-white/85">{text}</span>
      <span className="mt-5 inline-flex h-12 items-center gap-2 rounded-lg bg-brand-500 px-5 font-display text-base uppercase tracking-wide text-ink">
        {cta} <ArrowRight className="size-4" aria-hidden />
      </span>
      </span>
    </RoleLink>
  );
}
