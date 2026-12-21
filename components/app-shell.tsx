"use client";
import { ArrowLeft, ChefHat, Clock3, LayoutDashboard, LogOut, PartyPopper, UtensilsCrossed } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { postJSON, type Meta } from "@/hooks/use-live";
import { fmtClock } from "@/lib/format";
import Image from "next/image";
import { cn } from "./ui";

const NAV = [
  { href: "/student", label: "Mess", icon: UtensilsCrossed, role: "student" },
  { href: "/organiser", label: "Events", icon: PartyPopper, role: "organiser" },
  { href: "/committee", label: "Committee", icon: ChefHat, role: "committee" },
  { href: "/ops", label: "Ops", icon: LayoutDashboard, role: "ops" },
];

export function Wordmark({ light }: { light?: boolean }) {
  return (
    <Link href="/" className={cn("flex shrink-0 items-center gap-2 whitespace-nowrap font-display text-lg", light ? "text-white" : "text-ink")}>
      <span aria-hidden className="grid size-8 place-items-center rounded-lg bg-brand-500 text-ink">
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
      <span className={cn("rounded-full px-2.5 py-1", meta.swiggyMode === "live" ? "bg-green-50 text-ok" : "bg-white/12 text-white")}>
        {meta.swiggyMode === "live" ? "Live Swiggy" : "Demo data"}
      </span>
      {meta.demoClock && (
        <span role="status" aria-label={`Demo clock ${fmtClock(meta.demoClock)}`} className="tnum inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-brand-500 px-2.5 py-1 text-ink">
          <Clock3 className="size-3" aria-hidden /> <span className="sr-only lg:not-sr-only">Demo clock</span> {fmtClock(meta.demoClock)}
        </span>
      )}
    </div>
  );
}

type Tone = "mess" | "events" | "committee" | "ops";

/** Each section opens on a photo of the food it is about, darkened so the white headline reads. */
const TONES: Record<Tone, { photo: string; pos: string }> = {
  mess: { photo: "/food/mess-thali.webp", pos: "object-[50%_55%]" },
  events: { photo: "/food/chole-bhature.webp", pos: "object-center" },
  committee: { photo: "/food/rajma-chawal.webp", pos: "object-center" },
  ops: { photo: "/food/masala-chai.webp", pos: "object-[50%_40%]" },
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
    <div className="min-h-dvh bg-stone pb-24 md:pb-12">
      <header className="sticky top-0 z-30 bg-ink text-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 md:gap-6">
          <Wordmark light />
          <nav aria-label="Sections" className="hidden rounded-lg bg-white/10 p-1 md:flex">
            {NAV.map(({ href, label, icon: Icon, role: r }) => {
              const active = path.startsWith(href);
              const mine = !role || role === r;
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex h-9 items-center gap-1.5 rounded-md px-4 text-sm font-semibold transition-colors duration-150",
                    active ? "bg-brand-500 text-ink" : mine ? "text-white/85 hover:text-white" : "text-white/60 hover:text-white",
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
                className="inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-sm font-semibold text-white/85 transition-colors hover:bg-white/10 hover:text-white"
                aria-label="Switch role"
              >
                <LogOut className="size-4" aria-hidden />
                <span className="hidden xl:inline">Switch role</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <section className="relative isolate overflow-hidden bg-ink text-white">
        <Image src={t.photo} alt="" fill priority sizes="100vw" className={cn("-z-20 object-cover", t.pos)} />
        <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgb(0_0_0/0.82),rgb(0_0_0/0.55)_55%,rgb(0_0_0/0.35))]" />
        <div className={cn("mx-auto px-4 pb-8 pt-7 md:pb-12 md:pt-10", w)}>
          {back && (
            <Link href={back.href} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-white/85 hover:text-white hover:underline hover:underline-offset-4">
              <ArrowLeft className="size-4" aria-hidden /> {back.label}
            </Link>
          )}
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
            <div className="min-w-0">
              <h1 className="brush text-[1.75rem] text-white [text-shadow:0_2px_16px_rgb(0_0_0/0.45)] md:text-4xl">{title}</h1>
              {sub && <p className="mt-2 max-w-prose text-[15px] font-medium text-white/90">{sub}</p>}
            </div>
            {aside && <div className="shrink-0 rounded-xl bg-white px-4 py-3 text-ink shadow-lg">{aside}</div>}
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
                  <span className={cn("grid h-7 w-12 place-items-center rounded-lg transition-colors", active && "bg-brand-500")}>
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
