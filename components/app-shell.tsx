"use client";
import { ChefHat, Clock3, LayoutDashboard, LogOut, PartyPopper, UtensilsCrossed } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { postJSON, type Meta } from "@/hooks/use-live";
import { fmtClock } from "@/lib/format";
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
    <div className="flex items-center gap-1.5 whitespace-nowrap text-[11px] font-semibold">
      <span className={cn("rounded-full px-2 py-0.5", meta.swiggyMode === "live" ? "bg-green-50 text-ok" : "bg-brand-50 text-brand-700")}>
        {meta.swiggyMode === "live" ? "Live Swiggy" : "Demo data"}
      </span>
      {meta.demoClock && (
        <span role="status" aria-label={`Demo clock ${fmtClock(meta.demoClock)}`} className="inline-flex items-center gap-1 rounded-full bg-ink px-2 py-0.5 text-white">
          <Clock3 className="size-3" aria-hidden /> <span className="sr-only sm:not-sr-only">Demo clock</span> {fmtClock(meta.demoClock)}
        </span>
      )}
    </div>
  );
}

export function AppShell({ meta, title, children, wide }: { meta?: Meta; title: string; children: ReactNode; wide?: boolean }) {
  const path = usePathname();
  const router = useRouter();
  const role = meta?.viewer?.role;
  const switchOut = async () => {
    if (meta?.viewer?.via === "demo") await postJSON("/api/demo/role", { role: null }).catch(() => undefined);
    else await fetch("/api/auth/session", { method: "DELETE" }).catch(() => undefined);
    router.push("/");
  };
  return (
    <div className="min-h-dvh pb-24 md:pb-10">
      <header className="sticky top-0 z-20 border-b border-line bg-paper/90 backdrop-blur">
        <div className={cn("mx-auto flex h-14 items-center justify-between gap-3 px-4", wide ? "max-w-6xl" : "max-w-xl")}>
          <Wordmark />
          <div className="flex items-center gap-2">
            <ModePills meta={meta} />
            {meta?.viewer && (
              <button onClick={switchOut} className="rounded-lg p-2 text-ink-3 hover:bg-brand-50" aria-label="Switch role">
                <LogOut className="size-4" />
              </button>
            )}
          </div>
        </div>
      </header>
      <main className={cn("mx-auto px-4 pt-5", wide ? "max-w-6xl" : "max-w-xl")}>
        <h1 className="sr-only">{title}</h1>
        {children}
      </main>
      <nav aria-label="Sections" className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-card/95 backdrop-blur md:hidden">
        <ul className="mx-auto grid max-w-xl grid-cols-4">
          {NAV.map(({ href, label, icon: Icon, role: r }) => {
            const active = path.startsWith(href);
            const mine = !role || role === r;
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn("flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold", active ? "text-brand-700" : mine ? "text-ink-3" : "text-ink-3/50")}
                >
                  <Icon className="size-5" aria-hidden />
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
    <div className="rounded-[var(--radius-card)] border border-dashed border-line bg-card p-6 text-center">
      <p className="font-display text-lg font-bold">This screen is for the {need}</p>
      <p className="mt-1 text-sm text-ink-3">{error}</p>
      <div className="mt-4 flex justify-center gap-2">
        <button onClick={pick} className="h-11 rounded-lg bg-ink px-4 font-semibold text-white hover:bg-black">
          Continue as {need}
        </button>
        <Link href="/login" className="grid h-11 place-items-center rounded-xl border border-line px-4 font-semibold">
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
