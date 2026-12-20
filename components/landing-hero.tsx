"use client";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { postJSON } from "@/hooks/use-live";
import { cn } from "./ui";

/** The table spread behind the headline: six dishes tiled edge to edge, darkened so the type reads. */
const SPREAD = ["chole-bhature", "paneer-tikka", "biryani", "mess-thali", "matar-paneer", "poha"] as const;

const BUTTON = "inline-flex h-14 items-center justify-center rounded-lg px-6 font-display text-lg uppercase tracking-wide transition-transform hover:-translate-y-0.5 disabled:opacity-70 md:h-16 md:px-8 md:text-xl";

export function LandingHero() {
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const router = useRouter();

  const open = async (role: string, href: string) => {
    setBusy(role);
    setErr(null);
    try {
      await postJSON("/api/demo/role", { role });
      router.push(href);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't open the demo");
      setBusy(null);
    }
  };

  return (
    <section aria-labelledby="hero-title" className="relative isolate flex min-h-[92svh] flex-col overflow-hidden bg-ink text-white">
      {/* food spread */}
      <div aria-hidden className="absolute inset-0 -z-20 grid grid-cols-2 grid-rows-3 md:grid-cols-3 md:grid-rows-2">
        {SPREAD.map((d, i) => (
          <div key={d} className="relative overflow-hidden">
            <Image src={`/food/${d}.webp`} alt="" fill priority={i < 3} sizes="(min-width: 768px) 34vw, 50vw" className="scale-110 object-cover" />
          </div>
        ))}
      </div>
      <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_50%_50%,rgb(0_0_0/0.55),rgb(0_0_0/0.78))]" />

      {/* header sits on the photo */}
      <header className="relative z-10 mx-auto flex h-20 w-full max-w-7xl items-center gap-3 px-4 md:h-24">
        <Link href="/" className="flex items-center gap-2 font-display text-xl text-white md:text-2xl">
          <span aria-hidden className="grid size-9 place-items-center rounded-lg bg-brand-500 text-ink">
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
              <path d="M4 11h16M6 11v7M18 11v7M8 7.5c0-1.4 1.8-2.5 4-2.5s4 1.1 4 2.5" />
            </svg>
          </span>
          Campus Table
        </Link>
        <nav className="ml-auto flex items-center gap-2 md:gap-4">
          <Link href="/built" className="hidden text-sm font-semibold text-white/85 hover:text-white md:inline">
            How it&apos;s built
          </Link>
          <Link href="/login" className="hidden text-sm font-semibold text-white/85 hover:text-white sm:inline">
            Log in
          </Link>
          <Link href="/login" className="inline-flex h-11 items-center rounded-lg bg-brand-500 px-4 font-display text-base uppercase tracking-wide text-ink hover:bg-brand-600 md:h-12 md:px-5 md:text-lg">
            Sign up
          </Link>
        </nav>
      </header>

      <div className="relative mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center px-4 pb-10 pt-6 text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.35em] text-white/80 md:text-sm">Swiggy Campus Table</p>
        <h1 id="hero-title" className="brush mt-4 text-[2.6rem] leading-[0.95] text-white [text-shadow:0_4px_30px_rgb(0_0_0/0.35)] sm:text-6xl md:text-7xl lg:text-[6.75rem]">
          <span className="block">Mess top-ups</span>
          <span className="flex items-center justify-center gap-3 md:gap-6">
            <Sparkle className="hidden size-6 shrink-0 sm:block md:size-10" />
            <span className="md:whitespace-nowrap">and event meals</span>
            <Sparkle className="hidden size-6 shrink-0 sm:block md:size-10" />
          </span>
        </h1>
        <p className="mt-6 max-w-2xl text-base text-white/90 md:text-lg">
          Add a ₹30–70 extra to tonight&apos;s mess, or feed a 120-person hackathon within budget. Nearby kitchens cook to count and deliver to one spot.
        </p>
      </div>

      <div className="relative mx-auto w-full max-w-4xl px-4 pb-10 md:pb-14">
        <div className="grid gap-3 sm:grid-cols-3">
          <button onClick={() => open("student", "/student")} disabled={!!busy} className={cn(BUTTON, "bg-white text-ink")}>
            {busy === "student" ? "Opening…" : "Top up dinner"}
          </button>
          <button onClick={() => open("organiser", "/organiser/evt_codesprint")} disabled={!!busy} className={cn(BUTTON, "bg-brand-500 text-ink")}>
            {busy === "organiser" ? "Opening…" : "Plan an event"}
          </button>
          <a href="#how-title" className={cn(BUTTON, "bg-white text-ink")}>
            How it works
          </a>
        </div>
        {err && <p className="mt-3 rounded-md bg-white px-3 py-1.5 text-center text-sm text-danger">{err}</p>}
        <p className="mt-4 text-center text-sm text-white/75">Demo data · no real Swiggy orders are placed</p>
      </div>
    </section>
  );
}

function Sparkle({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className} fill="currentColor">
      <path d="M12 0c.6 6.4 5.6 11.4 12 12-6.4.6-11.4 5.6-12 12-.6-6.4-5.6-11.4-12-12C6.4 11.4 11.4 6.4 12 0Z" />
    </svg>
  );
}
