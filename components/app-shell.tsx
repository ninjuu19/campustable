"use client";
import { ArrowLeft, ChefHat, Clock3, LayoutDashboard, LogOut, PartyPopper, UtensilsCrossed } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { postJSON, type Meta } from "@/hooks/use-live";
import { fmtClock } from "@/lib/format";
import { ChaiGlass, Chilli, Coriander, Handi, LimeSlice, SamosaPlate, Sparkle, Thali } from "./food-art";
import { cn } from "./ui";

const NAV = [
  { href: "/student", label: "Mess", icon: UtensilsCrossed, role: "student" },
  { href: "/organiser", label: "Events", icon: PartyPopper, role: "organiser" },
  { href: "/committee", label: "Committee", icon: ChefHat, role: "committee" },
  { href: "/ops", label: "Ops", icon: LayoutDashboard, role: "ops" },
];

export function Wordmark() {
  return (
    <Link href="/" className="flex shrink-0 items-center gap-2 whitespace-nowrap font-display text-[17px] font-extrabold tracking-tight text-ink">
      <span aria-hidden className="grid size-8 place-items-center rounded-[10px] bg-brand-500 text-white">
        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
          <path d="M4 11h16M6 11v7M18 11v7M8 7.5c0-1.4 1.8-2.5 4-2.5s4 1.1 4 2.5" />
        </svg>
      </span>
      Campus Table
    </Link>
  );
}

export function ModePills({ meta }: { meta?: Meta }) {
  if (!meta) return null;
  return (
    <div className="flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold">
      <span className={cn("rounded-full px-2.5 py-1", meta.swiggyMode === "live" ? "bg-green-50 text-ok" : "bg-brand-50 text-brand-700")}>
        {meta.swiggyMode === "live" ? "Live Swiggy" : "Demo data"}
      </span>
      {meta.demoClock && (
        <span role="status" aria-label={`Demo clock ${fmtClock(meta.demoClock)}`} className="tnum inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-ink px-2.5 py-1 text-white">
          <Clock3 className="size-3" aria-hidden /> <span className="sr-only lg:not-sr-only">Demo clock</span> {fmtClock(meta.demoClock)}
        </span>
      )}
    </div>
  );
}

type Tone = "mess" | "events" | "committee" | "ops";

/** Each section wears the colour and food art it has on the landing page. */
const TONES: Record<Tone, { band: string; text: string; sub: string; art: ReactNode }> = {
  mess: {
    band: "bg-[#ffd9b0]",
    text: "text-ink",
    sub: "text-ink-2",
    art: (
      <>
        <Thali className="absolute -bottom-14 -right-10 w-36 rotate-[-6deg] sm:-bottom-16 sm:right-0 sm:w-52 md:right-[4%]" />
        <ChaiGlass className="absolute right-[34%] top-4 hidden w-10 rotate-[-8deg] md:block" />
      </>
    ),
  },
  events: {
    band: "bg-[#cfe9d6]",
    text: "text-ink",
    sub: "text-ink-2",
    art: (
      <>
        <Handi className="absolute -bottom-12 -right-8 w-32 sm:-bottom-14 sm:right-0 sm:w-48 md:right-[4%]" />
        <Sparkle className="absolute right-[30%] top-6 hidden w-4 md:block" />
        <Coriander className="absolute right-[24%] bottom-4 hidden w-9 rotate-[18deg] lg:block" />
      </>
    ),
  },
  committee: {
    band: "bg-brand-500",
    text: "text-ink",
    sub: "text-ink",
    art: (
      <>
        <SamosaPlate className="absolute -bottom-12 -right-12 w-44 rotate-[6deg] sm:-bottom-14 sm:right-0 sm:w-60 md:right-[4%]" />
        <Chilli className="absolute right-[32%] top-5 hidden w-12 rotate-[-25deg] md:block" />
        <LimeSlice className="absolute right-[26%] bottom-5 hidden w-7 lg:block" />
      </>
    ),
  },
  ops: {
    band: "bg-ink",
    text: "text-white",
    sub: "text-white/75",
    art: (
      <>
        <ChaiGlass className="absolute -bottom-6 right-4 w-14 rotate-[8deg] sm:right-[6%] sm:w-20" />
        <Sparkle className="absolute right-[18%] top-6 hidden w-3 sm:block" />
        <Sparkle className="absolute right-[30%] bottom-8 hidden w-2.5 md:block" />
      </>
    ),
  },
};

const WIDTH = { narrow: "max-w-xl", medium: "max-w-3xl", wide: "max-w-7xl" } as const;

export function AppShell({
  meta,
  title,
  sub,
  aside,
  back,
  tone,
  width = "narrow",
  children,
}: {
  meta?: Meta;
  title: string;
  sub?: ReactNode;
  aside?: ReactNode;
  back?: { href: string; label: string };
  tone: Tone;
  width?: keyof typeof WIDTH;
  children: ReactNode;
}) {
  const path = usePathname();
  const router = useRouter();
  const role = meta?.viewer?.role;
  const t = TONES[tone];
  const w = WIDTH[width];
  const switchOut = async () => {
    if (meta?.viewer?.via === "demo") await postJSON("/api/demo/role", { role: null }).catch(() => undefined);
    else await fetch("/api/auth/session", { method: "DELETE" }).catch(() => undefined);
    router.push("/");
  };
  return (
    <div className="min-h-dvh pb-24 md:pb-12">
      <header className="sticky top-0 z-30 border-b border-line bg-card">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 md:gap-6">
          <Wordmark />
          <nav aria-label="Sections" className="hidden rounded-full bg-paper p-1 md:flex">
            {NAV.map(({ href, label, icon: Icon, role: r }) => {
              const active = path.startsWith(href);
              const mine = !role || role === r;
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition-colors duration-150",
                    active ? "bg-card text-ink shadow-[0_1px_3px_rgb(0_0_0/0.12)]" : mine ? "text-ink-2 hover:text-ink" : "text-ink-3 hover:text-ink",
                  )}
                >
                  <Icon className="size-4" aria-hidden />
                  {label}
                </Link>
              );
            })}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <ModePills meta={meta} />
            {meta?.viewer && (
              <button
                onClick={switchOut}
                className="inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-sm font-semibold text-ink-2 transition-colors hover:bg-paper hover:text-ink"
                aria-label="Switch role"
              >
                <LogOut className="size-4" aria-hidden />
                <span className="hidden xl:inline">Switch role</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <section className={cn("relative isolate overflow-hidden", t.band)}>
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
          {t.art}
        </div>
        <div className={cn("mx-auto px-4 pb-8 pt-6 md:pb-10 md:pt-8", w)}>
          {back && (
            <Link href={back.href} className={cn("mb-3 inline-flex items-center gap-1 text-sm font-semibold hover:underline hover:underline-offset-4", t.sub)}>
              <ArrowLeft className="size-4" aria-hidden /> {back.label}
            </Link>
          )}
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 pr-24 sm:pr-40 md:pr-0">
            <div className="min-w-0">
              <h1 className={cn("font-display text-[1.75rem] font-extrabold leading-tight tracking-[-0.03em] md:text-4xl", t.text)}>{title}</h1>
              {sub && <p className={cn("mt-1.5 max-w-prose text-[15px] font-medium", t.sub)}>{sub}</p>}
            </div>
            {aside && <div className="shrink-0 md:mr-[clamp(0px,14vw,15rem)]">{aside}</div>}
          </div>
        </div>
      </section>

      <main className={cn("mx-auto px-4 pt-6", w)}>{children}</main>

      <nav aria-label="Sections" className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-card md:hidden">
        <ul className="mx-auto grid max-w-xl grid-cols-4">
          {NAV.map(({ href, label, icon: Icon, role: r }) => {
            const active = path.startsWith(href);
            const mine = !role || role === r;
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn("flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold", active ? "text-ink" : mine ? "text-ink-3" : "text-ink-3/60")}
                >
                  <span className={cn("grid h-7 w-12 place-items-center rounded-full transition-colors", active && "bg-brand-500")}>
                    <Icon className="size-5" aria-hidden />
                  </span>
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}

/** Shown when the screen's role doesn't match the session. */
export function RoleGate({ need, error, status }: { need: string; error?: string; status?: number }) {
  const router = useRouter();
  if (status !== 401 && status !== 403) return <ErrorState message={error ?? "Something went wrong"} />;
  const pick = async () => {
    await postJSON("/api/demo/role", { role: need });
    router.refresh();
    location.reload();
  };
  return (
    <div className="rounded-[var(--radius-card)] border border-line bg-card p-6 text-center">
      <p className="font-display text-lg font-bold">This screen is for the {need}</p>
      <p className="mt-1 text-sm text-ink-3">{error}</p>
      <div className="mt-4 flex justify-center gap-2">
        <button onClick={pick} className="h-11 rounded-lg bg-ink px-4 font-semibold text-white hover:bg-black">
          Continue as {need}
        </button>
        <Link href="/login" className="grid h-11 place-items-center rounded-lg border border-line px-4 font-semibold hover:bg-paper">
          Sign in
        </Link>
      </div>
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="rounded-[var(--radius-card)] border border-red-200 bg-red-50 p-4 text-sm text-danger">
      {message}
      {onRetry && (
        <button onClick={onRetry} className="ml-2 font-semibold underline">
          Retry
        </button>
      )}
    </div>
  );
}
