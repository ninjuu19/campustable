"use client";
import { ArrowRight, ChefHat, LayoutDashboard, PartyPopper, UtensilsCrossed } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { postJSON } from "@/hooks/use-live";

const ROLES = [
  { role: "student", label: "I'm a student", note: "Add to tonight's mess", href: "/student", icon: UtensilsCrossed },
  { role: "organiser", label: "I'm an organiser", note: "Plan a club meet or hackathon", href: "/organiser", icon: PartyPopper },
  { role: "committee", label: "Mess committee", note: "Menu, cutoff, confirm batch", href: "/committee", icon: ChefHat },
  { role: "ops", label: "Ops", note: "Tonight's board and demo clock", href: "/ops", icon: LayoutDashboard },
] as const;

export function RoleSwitcher() {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const go = async (role: string, href: string) => {
    setBusy(role);
    setErr(null);
    try {
      await postJSON("/api/demo/role", { role });
      router.push(href);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't switch role");
      setBusy(null);
    }
  };
  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {ROLES.map(({ role, label, note, href, icon: Icon }) => (
          <button
            key={role}
            onClick={() => go(role, href)}
            disabled={!!busy}
            className="group flex items-center gap-3 rounded-xl border border-line bg-card p-4 text-left transition-colors hover:border-ink disabled:opacity-60"
          >
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-brand-500 text-ink">
              <Icon className="size-5" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-display font-bold">{busy === role ? "Opening…" : label}</span>
              <span className="block text-sm text-ink-3">{note}</span>
            </span>
            <ArrowRight className="size-5 shrink-0 text-ink-3 transition-transform group-hover:translate-x-0.5 group-hover:text-ink" aria-hidden />
          </button>
        ))}
      </div>
      {err && <p className="mt-2 text-sm text-danger">{err}</p>}
    </div>
  );
}
