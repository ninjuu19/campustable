"use client";
import { ArrowRight, MapPin, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { postJSON } from "@/hooks/use-live";
import { Wordmark } from "./app-shell";
import { Splash } from "./splash";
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
      <header className="sticky top-0 z-30 bg-stone text-ink">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 md:gap-6">
          <div className="[&_a]:text-ink">
            <Wordmark />
          </div>
          <div role="tablist" aria-label="What are you planning?" className="hidden rounded-full bg-white p-1 sm:flex">
            {(Object.keys(MODES) as Mode[]).map((k) => (
              <button
                key={k}
                role="tab"
                aria-selected={mode === k}
                onClick={() => setMode(k)}
                className={cn("h-9 rounded-full px-4 text-sm font-semibold transition-colors", mode === k ? "bg-brand-500 text-ink" : "text-ink/80 hover:text-ink")}
              >
                {MODES[k].tab}
              </button>
            ))}
          </div>
          <div className="ml-auto flex items-center gap-2">
            <Link href="/login" className="hidden h-10 items-center rounded-full px-4 text-sm font-semibold text-ink hover:bg-white sm:inline-flex">
              Log in
            </Link>
            <Link href="/login" className="inline-flex h-10 items-center rounded-full bg-brand-500 px-4 text-sm font-semibold text-ink hover:bg-brand-600">
              Sign up
            </Link>
          </div>
        </div>
      </header>

      <section aria-labelledby="hero-title" className="relative isolate overflow-hidden bg-stone text-ink">
        {/* soft warm light behind the headline */}
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
          <Splash kind="swirl" className="absolute -left-16 -top-10 w-32 md:left-4 md:top-6 md:w-64" />
          <Splash kind="asterisk" className="absolute -bottom-10 -left-8 w-24 md:bottom-10 md:left-24 md:w-44" />
          <Splash kind="hash" className="absolute -right-12 -top-6 w-28 md:right-10 md:top-24 md:bottom-auto md:w-56" />
        </div>

        <div className="mx-auto flex min-h-[480px] max-w-4xl flex-col items-center justify-center px-4 py-16 text-center sm:py-20 md:min-h-[560px]">
          {/* mobile-only mode toggle */}
          <div role="tablist" aria-label="What are you planning?" className="mb-6 flex rounded-full bg-white p-1 sm:hidden">
            {(Object.keys(MODES) as Mode[]).map((k) => (
              <button
                key={k}
                role="tab"
                aria-selected={mode === k}
                onClick={() => setMode(k)}
                className={cn("h-9 rounded-full px-4 text-sm font-semibold", mode === k ? "bg-brand-500 text-ink" : "text-ink")}
              >
                {MODES[k].tab}
              </button>
            ))}
          </div>

          <p className="text-sm font-semibold uppercase tracking-[0.3em] text-ink/70">Swiggy Campus Table</p>
          <h1 id="hero-title" className="brush mt-3 text-[2.9rem] text-ink sm:text-6xl md:text-[5.5rem]">
            {m.title}
          </h1>
          <div className="mt-10 flex w-full max-w-xl flex-col gap-2 sm:flex-row">
            <div className="flex h-14 flex-1 items-center gap-3 rounded-full border border-ink/15 bg-white px-5 text-left">
              <m.icon className="size-5 shrink-0 text-brand-500" aria-hidden />
              <div className="min-w-0">
                <p className="truncate text-[15px] font-semibold text-ink">{m.field}</p>
                <p className="truncate text-xs text-ink/70">{m.hint}</p>
              </div>
            </div>
            <button onClick={go} disabled={busy} className="inline-flex h-14 shrink-0 items-center justify-center gap-2 rounded-full bg-brand-500 px-7 text-base font-semibold text-ink hover:bg-brand-600 disabled:opacity-70">
              {busy ? "Opening…" : m.cta} <ArrowRight className="size-4" aria-hidden />
            </button>
          </div>
          {err && <p className="mt-3 rounded-md bg-cream px-3 py-1.5 text-sm text-danger">{err}</p>}
          <p className="mt-5 text-sm font-medium text-ink/75">Demo data · no real Swiggy orders are placed</p>
        </div>
      </section>
    </>
  );
}
