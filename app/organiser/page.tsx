"use client";
import { FoodPhoto } from "@/components/food-photo";
import { CalendarPlus, ChevronRight, Repeat2, Sparkles, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AppShell, ErrorState, RoleGate } from "@/components/app-shell";
import { Badge, Button, Card, Segmented, Skeleton, cn, fieldClass } from "@/components/ui";
import { postJSON, useLiveUrl } from "@/hooks/use-live";
import { fmtDay, inr } from "@/lib/format";

type OrgData = {
  events: { id: string; name: string; type: "hackathon" | "club_meet"; headcount: number; budget: number; startsAt: string; dropLabel: string; planStatus: string | null; planTotal: number | null; replies: number }[];
  ai: boolean;
  now: string;
};

export default function OrganiserPage() {
  const live = useLiveUrl<OrgData>("/api/organiser", 8000);
  const d = live.data;
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  const repeat = async () => {
    setBusy(true);
    setErr(null);
    try {
      const r = await postJSON<{ id: string }>("/api/events/repeat", { headcount: 25 });
      router.push(`/organiser/${r.id}?step=plan`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't repeat last week");
      setBusy(false);
    }
  };

  return (
    <AppShell
      meta={live.meta}
      tone="events"
      width="medium"
      title="Your events"
      sub="Club meets and hackathons: diet poll, AI meal plan, one drop point."
      aside={
        d && (
          <Badge tone={d.ai ? "ink" : "muted"} className={d.ai ? undefined : "bg-card"}>
            <Sparkles className="size-3.5" aria-hidden /> {d.ai ? "Gemini planner on" : "Rule-based planner"}
          </Badge>
        )
      }
    >
      {live.loading && !d ? (
        <Skeleton className="h-64" />
      ) : live.error && !d ? (
        <RoleGate need="organiser" error={live.error} status={live.status} />
      ) : d ? (
        <div className="space-y-5">
          <Card className="flex flex-wrap items-center gap-4 p-4 sm:flex-nowrap">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-brand-500 text-ink">
              <Repeat2 className="size-5" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">Club meet this week?</p>
              <p className="text-sm text-ink-3">Same kitchens and saved diets, rescaled.</p>
            </div>
            <Button onClick={repeat} disabled={busy} className="max-sm:w-full">
              {busy ? "Planning…" : "Repeat last week for 25"}
            </Button>
          </Card>
          {err && <ErrorState message={err} />}

          <h2 className="pt-2 font-display text-xl font-bold">Upcoming</h2>
          {d.events.length === 0 && (
            <Card className="p-6 text-center">
              <p className="font-semibold">No events yet</p>
              <p className="mt-1 text-sm text-ink-3">Create one below. Attendees get a 10-second diet poll, then the planner builds the meals.</p>
            </Card>
          )}
          <ul className="space-y-3">
            {d.events.map((e, n) => (
              <li key={e.id}>
                <Link href={`/organiser/${e.id}`} className="group block rounded-[var(--radius-card)] border border-line bg-card p-4 transition-colors duration-150 hover:border-ink">
                  <div className="flex items-start justify-between gap-3">
                    <FoodPhoto dish={(["chole-bhature", "samosa", "puri-sabzi", "veg-pulao"] as const)[n % 4]} sizes="80px" className="size-16 shrink-0 rounded-xl shadow-none sm:size-20" />
                    <div className="min-w-0 flex-1">
                      <p className="font-display text-lg font-bold">{e.name}</p>
                      <p className="text-sm text-ink-3">
                        {fmtDay(e.startsAt)} · {e.dropLabel}
                      </p>
                    </div>
                    <ChevronRight className="mt-1 size-5 shrink-0 text-ink-3 transition-transform group-hover:translate-x-0.5 group-hover:text-ink" aria-hidden />
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2 text-xs">
                    <Badge>
                      <Users className="size-3.5" aria-hidden /> {e.headcount}
                    </Badge>
                    <Badge>{inr(e.budget)}</Badge>
                    <Badge>{e.replies ? `${e.replies} poll replies` : "No poll replies"}</Badge>
                    <Badge tone={e.planStatus === "approved" ? "ok" : e.planStatus ? "brand" : "muted"}>
                      {e.planStatus === "approved" ? `Approved · ${inr(e.planTotal ?? 0)}` : e.planStatus ? `Draft plan · ${inr(e.planTotal ?? 0)}` : "No plan yet"}
                    </Badge>
                  </div>
                </Link>
              </li>
            ))}
          </ul>

          {showCreate ? (
            <CreateEvent onCancel={() => setShowCreate(false)} onCreated={(id) => router.push(`/organiser/${id}`)} />
          ) : (
            <Button variant="outline" size="lg" onClick={() => setShowCreate(true)}>
              <CalendarPlus className="size-5" aria-hidden /> Create event
            </Button>
          )}
        </div>
      ) : null}
    </AppShell>
  );
}

/** Next Saturday 6 pm IST as a datetime-local value. */
function nextSaturdayIST(): string {
  const ist = new Date(Date.now() + 5.5 * 3600_000); // UTC fields now read as IST
  ist.setUTCDate(ist.getUTCDate() + ((6 - ist.getUTCDay() + 7) % 7 || 7));
  return `${ist.toISOString().slice(0, 10)}T18:00`;
}

/* Step 1 — Create event */
function CreateEvent({ onCancel, onCreated }: { onCancel: () => void; onCreated: (id: string) => void }) {
  const [f, setF] = useState(() => ({
    name: "CodeSprint 24h",
    headcount: 120,
    budget: 40000,
    start: nextSaturdayIST(),
    hours: 24,
    dropLabel: "Lab block gate",
    type: "hackathon" as "hackathon" | "club_meet",
  }));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const field = fieldClass;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const startsAt = new Date(`${f.start}:00+05:30`);
      const endsAt = new Date(startsAt.getTime() + f.hours * 3600_000);
      const r = await postJSON<{ id: string }>("/api/events", {
        name: f.name,
        headcount: f.headcount,
        budget: f.budget,
        startsAt: startsAt.toISOString(),
        endsAt: endsAt.toISOString(),
        dropLabel: f.dropLabel,
        type: f.type,
      });
      onCreated(r.id);
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Couldn't create the event");
      setBusy(false);
    }
  };

  return (
    <Card className="p-5">
      <form onSubmit={submit} className="space-y-4">
        <h3 className="font-display text-lg font-bold">Create event</h3>
        <Segmented
          label="Event type"
          value={f.type}
          options={[
            ["hackathon", "Hackathon"],
            ["club_meet", "Club meet"],
          ]}
          onChange={(t) => setF({ ...f, type: t, hours: t === "club_meet" ? 2 : 24 })}
        />
        <label className="block">
          <span className="text-sm font-medium">Name</span>
          <input className={field} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="text-sm font-medium">Headcount</span>
            <input className={cn(field, "tnum")} type="number" min={5} value={f.headcount} onChange={(e) => setF({ ...f, headcount: Number(e.target.value) })} required />
          </label>
          <label className="block">
            <span className="text-sm font-medium">Budget (₹)</span>
            <input className={cn(field, "tnum")} type="number" min={500} step={100} value={f.budget} onChange={(e) => setF({ ...f, budget: Number(e.target.value) })} required />
          </label>
        </div>
        <div className="grid grid-cols-[1.6fr_1fr] gap-3">
          <label className="block">
            <span className="text-sm font-medium">Starts</span>
            <input className={cn(field, "tnum")} type="datetime-local" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} required />
          </label>
          <label className="block">
            <span className="text-sm font-medium">Hours</span>
            <input className={cn(field, "tnum")} type="number" min={1} max={72} value={f.hours} onChange={(e) => setF({ ...f, hours: Number(e.target.value) })} required />
          </label>
        </div>
        <label className="block">
          <span className="text-sm font-medium">Drop point</span>
          <input className={field} value={f.dropLabel} onChange={(e) => setF({ ...f, dropLabel: e.target.value })} required />
        </label>
        {err && <ErrorState message={err} />}
        <div className="flex gap-2">
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" className="flex-1" disabled={busy}>
            {busy ? "Creating…" : "Create & open diet poll"}
          </Button>
        </div>
      </form>
    </Card>
  );
}
