"use client";
import { MapPin, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { postJSON } from "@/hooks/use-live";
import { ChaiGlass, Chilli, Coriander, Handi, LimeSlice, SamosaPlate, Sparkle, Thali } from "./food-art";
import { Wordmark } from "./app-shell";
import { cn } from "./ui";

const MODES = {
  mess: {
    tab: "Mess top-up",
    title: "Tonight’s mess, topped up.",
    icon: MapPin,
    field: "Hostel B mess door",
    hint: "Rajma, rice, roti at 8 pm · order by 4 pm",
    cta: "See add-ons",
    role: "student",
    href: "/student",
  },
  events: {
    tab: "Events",
    title: "Feed the whole hackathon.",
    icon: Users,
    field: "CodeSprint 24h · 120 people",
    hint: "₹40,000 · Lab block gate · 3 timed meals",
    cta: "Plan the meals",
    role: "organiser",
    href: "/organiser/evt_codesprint",
  },
} as const;
type Mode = keyof typeof MODES;

export function LandingHero() {
  const [mode, setMode] = useState<Mode>("mess");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const router = useRouter();
  const m = MODES[mode];

  const go = async () => {
    setBusy(true);
    setErr(null);
    try {
      await postJSON("/api/demo/role", { role: m.role });
      router.push(m.href);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't open the demo");
      setBusy(false);
    }
  };

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line bg-card">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 md:gap-6">
          <Wordmark />
          <div role="tablist" aria-label="What are you planning?" className="hidden rounded-full bg-paper p-1 sm:flex">
            {(Object.keys(MODES) as Mode[]).map((k) => (
              <button
                key={k}
                role="tab"
                aria-selected={mode === k}
                onClick={() => setMode(k)}
                className={cn("h-9 rounded-full px-4 text-sm font-semibold transition-colors", mode === k ? "bg-card text-ink shadow-[0_1px_3px_rgb(0_0_0/0.12)]" : "text-ink-2 hover:text-ink")}
              >
                {MODES[k].tab}
              </button>
            ))}
          </div>
          <div className="ml-auto flex items-center gap-2">
            <Link href="/login" className="hidden h-10 items-center rounded-full px-4 text-sm font-semibold hover:bg-paper sm:inline-flex">
              Log in
            </Link>
            <Link href="/login" className="inline-flex h-10 items-center rounded-full bg-ink px-4 text-sm font-semibold text-white hover:bg-black">
              Sign up
            </Link>
          </div>
        </div>
      </header>

      <section aria-labelledby="hero-title" className="relative isolate overflow-hidden bg-brand-500">
        {/* food art bleeding off the edges */}
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
          <Thali className="absolute -left-24 -top-24 w-48 rotate-[-8deg] sm:-left-20 sm:-top-16 sm:w-72 md:-left-10 md:-top-20 md:w-[22rem]" />
          <ChaiGlass className="absolute right-3 top-3 w-12 rotate-[10deg] sm:right-[8%] sm:w-20 md:top-8 md:w-24" />
          <Handi className="absolute -bottom-12 -right-10 w-40 rotate-[-6deg] sm:-bottom-10 sm:-right-14 sm:w-64 md:-bottom-16 md:right-[-2rem] md:w-[22rem]" />
          <SamosaPlate className="absolute -bottom-14 -left-16 hidden w-72 rotate-[8deg] sm:block md:-bottom-12 md:left-[2%] md:w-[20rem]" />
          <LimeSlice className="absolute left-[38%] top-6 hidden w-9 md:block" />
          <LimeSlice className="absolute bottom-24 right-[30%] hidden w-8 lg:block" />
          <Chilli className="absolute right-[26%] top-10 hidden w-16 rotate-[-25deg] md:block" />
          <Chilli className="absolute bottom-8 left-[40%] hidden w-14 rotate-[18deg] lg:block" />
          <Coriander className="absolute left-[24%] top-[46%] hidden w-10 rotate-[-15deg] md:block" />
          <Coriander className="absolute right-[18%] top-[40%] hidden w-9 rotate-[20deg] lg:block" />
          <Sparkle className="absolute left-[30%] top-[18%] hidden w-3 sm:block" />
          <Sparkle className="absolute right-[36%] top-[70%] hidden w-3.5 sm:block" />
          <Sparkle className="absolute left-[14%] top-[60%] hidden w-2.5 md:block" />
          <Sparkle className="absolute right-[12%] top-[28%] w-2.5" />
        </div>

        <div className="mx-auto flex min-h-[460px] max-w-3xl flex-col items-center justify-center px-4 pb-36 pt-20 text-center sm:py-20 md:min-h-[540px]">
          {/* mobile-only mode toggle */}
          <div role="tablist" aria-label="What are you planning?" className="mb-6 flex rounded-full bg-card/90 p-1 sm:hidden">
            {(Object.keys(MODES) as Mode[]).map((k) => (
              <button
                key={k}
                role="tab"
                aria-selected={mode === k}
                onClick={() => setMode(k)}
                className={cn("h-9 rounded-full px-4 text-sm font-semibold", mode === k ? "bg-ink text-white" : "text-ink")}
              >
                {MODES[k].tab}
              </button>
            ))}
          </div>

          <h1 id="hero-title" className="font-display text-[2.5rem] font-extrabold leading-[1.02] tracking-[-0.035em] text-ink sm:text-5xl md:text-6xl">
            {m.title}
          </h1>

          <div className="mt-8 flex w-full max-w-xl flex-col gap-2 sm:flex-row">
            <div className="flex h-14 flex-1 items-center gap-3 rounded-lg bg-card px-4 text-left shadow-[0_2px_10px_rgb(0_0_0/0.08)]">
              <m.icon className="size-5 shrink-0 text-ink" aria-hidden />
              <div className="min-w-0">
                <p className="truncate text-[15px] font-semibold text-ink">{m.field}</p>
                <p className="truncate text-xs text-ink-3">{m.hint}</p>
              </div>
            </div>
            <button onClick={go} disabled={busy} className="h-14 shrink-0 rounded-lg bg-ink px-6 text-base font-semibold text-white hover:bg-black disabled:opacity-70">
              {busy ? "Opening…" : m.cta}
            </button>
          </div>
          {err && <p className="mt-3 rounded-md bg-card px-3 py-1.5 text-sm text-danger">{err}</p>}
          <p className="mt-5 text-sm font-medium text-ink">Demo data · no real Swiggy orders are placed</p>
        </div>
      </section>
    </>
  );
}
