import { ArrowRight } from "lucide-react";
import Image from "next/image";
import { RoleLink } from "./role-link";
import { SiteHeader } from "./site-header";
import { cn } from "./ui";

type Door = {
  role: string;
  href: string;
  who: string;
  verb: string;
  text: string;
  action: string;
  photo?: string;
};

/** The three people Campus Table is for. Each door opens that role's demo. */
const DOORS: Door[] = [
  {
    role: "student",
    href: "/student",
    who: "For students, every evening",
    verb: "Top up tonight's dinner",
    text: "Add paneer, eggs or a shake to the mess menu for ₹30–70. Order by 4 pm, pick it up at 8.",
    action: "Add to tonight's dinner",
    photo: "paneer-tikka",
  },
  {
    role: "committee",
    href: "/committee",
    who: "For the mess committee, every evening",
    verb: "Post the menu, confirm the batch",
    text: "Set tonight's menu and cutoff. Add-ons are grouped by kitchen into orders of ₹1,000 or less, and nothing is ordered until you confirm.",
    action: "Open committee view",
  },
  {
    role: "organiser",
    href: "/organiser/evt_codesprint",
    who: "For clubs, fests and hackathons",
    verb: "Feed 120 people within budget",
    text: "A 10-second diet poll, a timed meal plan from nearby kitchens, one approval, and every order tracked.",
    action: "Plan an event",
    photo: "biryani",
  },
];

export type Tally = { total: number; value: number; kitchens: { name: string; count: number }[] };

export function LandingHero({ tally }: { tally: Tally }) {
  return (
    <section aria-labelledby="hero-title" className="flex min-h-svh flex-col overflow-hidden bg-maroon text-cream">
      <SiteHeader />

      <div className="mx-auto grid w-full max-w-7xl gap-5 px-4 pb-5 pt-2 md:grid-cols-[1fr_minmax(0,22rem)] md:items-end md:gap-12 md:pb-10 md:pt-8">
        <h1 id="hero-title" className="poster text-[2.6rem] leading-[0.95] text-cream sm:text-6xl lg:text-[4.25rem]">
          One table,
          <br />
          three ways in.
        </h1>
        <div className="text-base text-cream/85 md:text-lg">
          <p>Mess add-ons and event meals for your campus, ordered on Swiggy as a few batched deliveries to one spot at a set time.</p>
          <p className="mt-3 hidden text-sm text-cream/60 md:block">Pick who you are to open the demo. Sample data, no real orders.</p>
        </div>
      </div>

      <ul className="grid flex-1 gap-1 md:grid-cols-3">
        {DOORS.map((d, i) => (
          <li key={d.role} className="door-in flex" style={{ animationDelay: `${120 + i * 90}ms` }}>
            <DoorCard door={d} tally={d.photo ? undefined : tally} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function DoorCard({ door, tally }: { door: Door; tally?: Tally }) {
  const orange = !door.photo;
  return (
    <RoleLink
      role={door.role}
      href={door.href}
      label={`${door.verb}: ${door.action}`}
      className={cn(
        "group relative isolate flex min-h-[9.5rem] w-full flex-col justify-end overflow-hidden p-5 md:min-h-[24rem] md:p-8 lg:p-10",
        orange ? "bg-brand-500 text-ink" : "bg-maroon-2 text-cream",
      )}
    >
      {door.photo && (
        <>
          <Image
            src={`/food/${door.photo}.webp`}
            alt=""
            fill
            priority
            sizes="(min-width: 768px) 34vw, 100vw"
            className="-z-20 object-cover transition-transform duration-700 ease-out group-hover:scale-105"
          />
          <span aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-maroon from-35% via-maroon/75 to-maroon/10" />
        </>
      )}
      {tally && (
        <span aria-hidden className="mb-auto hidden w-full max-w-xs pb-8 md:block">
          <span className="block text-sm font-semibold text-ink">Tonight&apos;s batch at Hostel B</span>
          {tally.kitchens.map((k) => (
            <span key={k.name} className="flex justify-between border-b border-ink/30 py-1.5 text-[15px] text-ink">
              <span>{k.name}</span>
              <span className="tabular-nums">{k.count}</span>
            </span>
          ))}
          <span className="flex justify-between pt-1.5 font-display text-lg text-ink">
            <span>{tally.total} add-ons</span>
            <span className="tabular-nums">₹{tally.value.toLocaleString("en-IN")}</span>
          </span>
        </span>
      )}
      <span className="brush block max-w-[16ch] text-2xl md:text-[2rem]">{door.verb}</span>
      <span className={cn("mt-3 hidden max-w-[42ch] text-[15px] leading-relaxed md:block md:text-base", orange ? "text-ink" : "text-cream/85")}>{door.text}</span>
      <span className={cn("mt-2 block text-sm font-semibold md:mt-3", orange ? "text-ink" : "text-cream/75")}>{door.who}</span>
      <span className={cn("mt-4 inline-flex h-11 md:mt-6 md:h-12 items-center gap-2 self-start whitespace-nowrap rounded-xl px-5 text-base font-bold", orange ? "bg-ink text-white" : "bg-cream text-ink")}>
        {door.action}
        <ArrowRight className="size-4 transition-transform duration-300 ease-out group-hover:translate-x-1" aria-hidden />
      </span>
    </RoleLink>
  );
}
