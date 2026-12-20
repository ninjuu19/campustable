"use client";
import { AlertTriangle, ArrowLeft, Check, ChevronDown, Clock3, Copy, RefreshCw, Repeat2, ShieldCheck, Sparkles } from "lucide-react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { Suspense, useState } from "react";
import { AppShell, ErrorState, RoleGate } from "@/components/app-shell";
import { Badge, Button, Card, DietDot, Skeleton, cn } from "@/components/ui";
import { postJSON, useLiveUrl } from "@/hooks/use-live";
import { fmtClock, fmtDay, inr } from "@/lib/format";

type Counts = { veg: number; nonveg: number; jain: number; vegan: number; allergies: Record<string, number>; total: number };
type Item = { menuItemId: string; name: string; price: number; qty: number; dietTag: string; confirmWithRestaurant: boolean };
type Kitchen = { restaurantId: string; restaurantName: string; items: Item[]; subtotal: number; subOrders: number };
type Meal = { mealName: string; time: string; kitchens: Kitchen[]; subtotal: number };
type EventData = {
  event: { id: string; name: string; type: string; headcount: number; budget: number; startsAt: string; endsAt: string; dropLabel: string; pollToken: string; templateOf: string | null };
  poll: { replies: number; counts: Counts; fromSaved: boolean; flagged: { id: string; name: string; raw: string; diet: string; confidence: number }[]; recent: { name: string; raw: string; diet?: string; allergies: string[] }[] };
  budgetSplit: { mealName: string; budget: number; subOrders: number }[] | null;
  plan: null | { id: string; version: number; status: string; meals: Meal[]; total: number; perHead: number; warnings: string[]; source: "gemini" | "rules"; excluded?: string[] };
  tracking: { mealName: string; time: string; scheduledAt: string; status: string; kitchens: { restaurantName: string; subOrders: { id: string; toPay: number | null; status: string; swiggyOrderId: string | null; etaText: string | null; items: string }[] }[] }[];
  ai: boolean;
  aiError: { at: string; message: string } | null;
  now: string;
};

type Step = "poll" | "plan" | "track";

export default function EventPage() {
  return (
    <Suspense fallback={<Skeleton className="m-4 h-64" />}>
      <EventScreen />
    </Suspense>
  );
}

function EventScreen() {
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const live = useLiveUrl<EventData>(`/api/events/${id}`, 5000);
  const d = live.data;
  const [step, setStep] = useState<Step | null>((params.get("step") as Step) || null);
  const current: Step = step ?? (d?.plan?.status === "approved" ? "track" : d?.plan ? "plan" : "poll");

  return (
    <AppShell meta={live.meta} title="Event planner">
      {live.loading && !d ? (
        <Skeleton className="h-64" />
      ) : live.error && !d ? (
        <RoleGate need="organiser" error={live.error} status={live.status} />
      ) : d ? (
        <div className="space-y-5">
          <Link href="/organiser" className="inline-flex items-center gap-1 text-sm font-semibold text-ink-3 hover:text-ink">
            <ArrowLeft className="size-4" aria-hidden /> Events
          </Link>
          <header>
            <h2 className="font-display text-2xl font-extrabold">{d.event.name}</h2>
            <p className="text-sm text-ink-3">
              {d.event.headcount} people · {inr(d.event.budget)} · {fmtDay(d.event.startsAt)} → {fmtDay(d.event.endsAt)} · {d.event.dropLabel}
            </p>
          </header>
          <nav className="grid grid-cols-3 gap-1 rounded-xl bg-line/60 p-1" aria-label="Steps">
            {(
              [
                ["poll", "Diet poll"],
                ["plan", "AI plan"],
                ["track", "Order & track"],
              ] as [Step, string][]
            ).map(([s, label], i) => (
              <button
                key={s}
                onClick={() => setStep(s)}
                aria-current={current === s ? "step" : undefined}
                className={cn("h-10 rounded-lg text-sm font-semibold", current === s ? "bg-card text-ink shadow-[var(--shadow-card)]" : "text-ink-3")}
              >
                {i + 2}. {label}
              </button>
            ))}
          </nav>
          {current === "poll" && <PollStep d={d} refresh={live.refresh} onNext={() => setStep("plan")} />}
          {current === "plan" && <PlanStep d={d} refresh={live.refresh} onApproved={() => setStep("track")} />}
          {current === "track" && <TrackStep d={d} refresh={live.refresh} demo={live.meta?.swiggyMode !== "live"} />}
        </div>
      ) : null}
    </AppShell>
  );
}

function DietChips({ c }: { c: Counts }) {
  const chips: [string, number, boolean | null][] = [
    ["Veg", c.veg, true],
    ["Non-veg", c.nonveg, false],
    ["Jain", c.jain, true],
    ["Vegan", c.vegan, true],
    ...Object.entries(c.allergies).map(([a, n]) => [`${a[0].toUpperCase()}${a.slice(1)} allergy`, n, null] as [string, number, null]),
  ];
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Diet counts">
      {chips
        .filter(([, n]) => n > 0)
        .map(([label, n, veg]) => (
          <li key={label} className={cn("inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold", veg === null ? "border-red-200 bg-red-50 text-danger" : "border-line bg-card")}>
            {veg !== null && <DietDot veg={veg} className="size-3.5" />}
            {veg === null && <AlertTriangle className="size-3.5" aria-hidden />}
            {label} <span className="tnum">{n}</span>
          </li>
        ))}
    </ul>
  );
}

/* Step 2 — Diet poll */
function PollStep({ d, refresh, onNext }: { d: EventData; refresh: () => void; onNext: () => void }) {
  const link = typeof window !== "undefined" ? `${window.location.origin}/poll/${d.event.pollToken}` : `/poll/${d.event.pollToken}`;
  const [copied, setCopied] = useState(false);
  const fix = async (responseId: string, diet: string) => {
    await postJSON(`/api/events/${d.event.id}/poll-fix`, { responseId, diet });
    refresh();
  };
  const pct = Math.min(100, Math.round((d.poll.replies / d.event.headcount) * 100));
  return (
    <div className="space-y-4">
      <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
        <div className="self-start rounded-xl border border-line bg-white p-2">
          <QRCodeSVG value={link} size={120} aria-label="QR code for the diet poll" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm text-ink-3">10-second diet poll · share with attendees</p>
          <p className="truncate font-mono text-sm">{link}</p>
          <div className="mt-2 flex gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                await navigator.clipboard.writeText(link).catch(() => undefined);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
            >
              {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />} {copied ? "Copied" : "Copy link"}
            </Button>
            <Link href={`/poll/${d.event.pollToken}`} target="_blank" className="grid h-9 place-items-center rounded-xl px-3 text-sm font-semibold text-brand-700 hover:bg-brand-50">
              Open poll
            </Link>
          </div>
        </div>
      </Card>

      <Card className="p-5">
        <div className="flex items-baseline justify-between">
          <p className="font-display text-3xl font-extrabold tnum" aria-live="polite">
            {d.poll.fromSaved ? d.event.headcount : d.poll.replies} <span className="text-base font-semibold text-ink-3">of {d.event.headcount} {d.poll.fromSaved ? "(saved diets)" : "replied"}</span>
          </p>
        </div>
        {!d.poll.fromSaved && (
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-brand-500 transition-[width]" style={{ width: `${pct}%` }} />
          </div>
        )}
        <div className="mt-4">
          <DietChips c={d.poll.counts} />
        </div>
      </Card>

      {d.poll.flagged.length > 0 && (
        <Card className="p-5">
          <h3 className="font-semibold">Check {d.poll.flagged.length} unclear {d.poll.flagged.length === 1 ? "answer" : "answers"}</h3>
          <ul className="mt-3 divide-y divide-line">
            {d.poll.flagged.map((r) => (
              <li key={r.id} className="py-3">
                <p className="text-sm">
                  <span className="font-semibold">{r.name}</span> wrote “{r.raw}”
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {(["veg", "nonveg", "jain", "vegan"] as const).map((g) => (
                    <button
                      key={g}
                      onClick={() => fix(r.id, g)}
                      className={cn("h-8 rounded-lg border px-3 text-xs font-semibold", r.diet === g ? "border-brand-500 bg-brand-50 text-brand-700" : "border-line hover:bg-brand-50")}
                    >
                      {g === "nonveg" ? "Non-veg" : g[0].toUpperCase() + g.slice(1)}
                    </button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {d.budgetSplit && (
        <Card className="p-5">
          <h3 className="font-semibold">Budget split</h3>
          <ul className="mt-2 grid grid-cols-3 gap-2 text-sm">
            {d.budgetSplit.map((m) => (
              <li key={m.mealName} className="rounded-xl bg-paper p-3">
                <p className="text-ink-3">{m.mealName}</p>
                <p className="tnum font-display text-lg font-bold">{inr(m.budget)}</p>
                <p className="text-xs text-ink-3">≈ {m.subOrders} orders under ₹1,000</p>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Button size="lg" onClick={onNext}>
        <Sparkles className="size-5" aria-hidden /> Plan the meals
      </Button>
    </div>
  );
}

/* Step 3 — AI meal plan */
function PlanStep({ d, refresh, onApproved }: { d: EventData; refresh: () => void; onApproved: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [openState, setOpen] = useState<string | null | undefined>(undefined);
  const [confirming, setConfirming] = useState(false);
  const plan = d.plan;
  const open = openState === undefined ? (plan?.meals[0]?.mealName ?? null) : openState; // first meal open by default
  const draft = !plan || plan.status === "draft";

  const run = async (key: string, fn: () => Promise<unknown>) => {
    setBusy(key);
    setErr(null);
    try {
      await fn();
      await refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(null);
    }
  };
  const generate = (exclude?: string[]) => run(exclude ? `swap:${exclude[0]}` : "gen", () => postJSON(`/api/events/${d.event.id}/plan`, { exclude }));
  const approve = () =>
    run("approve", async () => {
      await postJSON(`/api/events/${d.event.id}/approve`, { planId: plan!.id, confirm: true });
      onApproved();
    });

  if (!plan)
    return (
      <Card className="grid place-items-center gap-3 p-8 text-center">
        <Sparkles className="size-8 text-brand-500" aria-hidden />
        <p className="font-display text-lg font-bold">Let the planner build a timed menu</p>
        <p className="max-w-sm text-sm text-ink-3">It uses the live diet counts, the budget and the open kitchens near {d.event.dropLabel}, with at most 2 kitchens per meal.</p>
        {err && <ErrorState message={err} />}
        <Button onClick={() => generate()} disabled={!!busy}>
          {busy ? "Planning…" : "Generate plan"}
        </Button>
      </Card>
    );

  const subOrders = plan.meals.reduce((a, m) => a + m.kitchens.reduce((b, k) => b + k.subOrders, 0), 0);
  return (
    <div className="space-y-4">
      <Card className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="tnum font-display text-3xl font-extrabold">
              {inr(plan.total)} <span className="text-base font-semibold text-ink-3">· {inr(plan.perHead)} a head</span>
            </p>
            <p className="text-sm text-ink-3">
              {plan.meals.length} timed {plan.meals.length === 1 ? "drop" : "drops"} · {subOrders} Swiggy orders (≤ ₹1,000 each) · {inr(d.event.budget - plan.total)} under budget
            </p>
          </div>
          <Badge tone={plan.source === "gemini" ? "ok" : "muted"}>
            <Sparkles className="size-3.5" aria-hidden /> {plan.source === "gemini" ? "Gemini" : "Rules"} · v{plan.version}
          </Badge>
        </div>
        <DietChips c={d.poll.counts} />
        {plan.source === "rules" && d.ai && d.aiError && (
          <p className="mt-3 text-xs text-ink-3">Gemini didn&apos;t answer ({d.aiError.message}), so the rule-based planner made this plan.</p>
        )}
      </Card>

      {plan.warnings.length > 0 && (
        <Card className="border-amber-200 bg-amber-50 p-4">
          <ul className="space-y-1.5 text-sm text-warn">
            {plan.warnings.map((w) => (
              <li key={w} className="flex gap-2">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden /> <span>{w}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <ol className="space-y-3">
        {plan.meals.map((m) => {
          const isOpen = open === m.mealName;
          return (
            <li key={m.mealName}>
              <Card>
                <button onClick={() => setOpen(isOpen ? null : m.mealName)} aria-expanded={isOpen} className="flex w-full items-center gap-3 p-4 text-left">
                  <span className="tnum w-20 shrink-0 font-display text-lg font-bold">{fmtClock(m.time)}</span>
                  <span className="flex-1">
                    <span className="block font-semibold">{m.mealName}</span>
                    <span className="block text-sm text-ink-3">
                      {m.kitchens.length} {m.kitchens.length === 1 ? "kitchen" : "kitchens"} · {inr(m.subtotal)} · {m.kitchens.reduce((a, k) => a + k.subOrders, 0)} orders
                    </span>
                  </span>
                  <ChevronDown className={cn("size-5 text-ink-3 transition-transform", isOpen && "rotate-180")} aria-hidden />
                </button>
                {isOpen && (
                  <div className="space-y-3 border-t border-line p-4">
                    {m.kitchens.map((k) => (
                      <div key={k.restaurantId} className="rounded-xl border border-line">
                        <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
                          <p className="font-semibold">{k.restaurantName}</p>
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-ink-3">{k.subOrders} orders</span>
                            {draft && (
                              <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => generate([k.restaurantId])}>
                                <Repeat2 className="size-4" aria-hidden /> {busy === `swap:${k.restaurantId}` ? "Swapping…" : "Swap"}
                              </Button>
                            )}
                          </div>
                        </div>
                        <ul className="divide-y divide-line text-sm">
                          {k.items.map((i) => (
                            <li key={`${i.menuItemId}-${i.dietTag}`} className="flex items-center gap-2 px-3 py-2">
                              <span className="flex-1">
                                {i.name} <span className="text-ink-3">× {i.qty}</span>
                                {i.confirmWithRestaurant && <span className="ml-2 rounded bg-amber-50 px-1.5 py-0.5 text-[11px] font-semibold text-warn">Confirm with restaurant</span>}
                              </span>
                              <Badge className="capitalize">{i.dietTag === "nonveg" ? "non-veg" : i.dietTag}</Badge>
                              <span className="tnum w-16 text-right font-semibold">{inr(i.price * i.qty)}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </li>
          );
        })}
      </ol>

      {err && <ErrorState message={err} />}
      {draft ? (
        confirming ? (
          <Card className="border-brand-500 p-5 ring-2 ring-brand-100">
            <p className="font-semibold">Approve and schedule {subOrders} Swiggy orders?</p>
            <p className="mt-1 text-sm text-ink-3">
              {inr(plan.total)} cash on delivery to {d.event.dropLabel}. Each meal is ordered about an hour before it&apos;s served. Allergy notes above still need a call to the kitchens.
            </p>
            <div className="mt-3 flex gap-2">
              <Button variant="ghost" onClick={() => setConfirming(false)}>
                Back
              </Button>
              <Button className="flex-1" onClick={approve} disabled={!!busy}>
                <ShieldCheck className="size-5" aria-hidden /> {busy === "approve" ? "Scheduling…" : "Confirm & schedule"}
              </Button>
            </div>
          </Card>
        ) : (
          <div className="grid grid-cols-[1fr_2fr] gap-2">
            <Button variant="outline" size="lg" onClick={() => generate()} disabled={!!busy}>
              <RefreshCw className="size-4" aria-hidden /> {busy === "gen" ? "…" : "Regenerate"}
            </Button>
            <Button size="lg" onClick={() => setConfirming(true)} disabled={!!busy}>
              Approve plan
            </Button>
          </div>
        )
      ) : (
        <Badge tone="ok" className="px-3 py-2 text-sm">
          <Check className="size-4" aria-hidden /> Approved · orders scheduled
        </Badge>
      )}
    </div>
  );
}

/* Step 4 — Order & track */
function TrackStep({ d, refresh, demo }: { d: EventData; refresh: () => void; demo: boolean }) {
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  if (!d.plan || d.plan.status === "draft")
    return <Card className="p-6 text-center text-sm text-ink-3">Approve a plan first, then every order shows up here with its live ETA.</Card>;

  const jump = async (key: string, at: string | null) => {
    setBusy(key);
    try {
      await postJSON("/api/demo/clock-at", { at });
      await refresh();
    } finally {
      setBusy(null);
    }
  };
  const tone = (s: string) => (s === "delivered" ? "ok" : s === "on the way" || s === "cooking" ? "brand" : s === "needs attention" ? "danger" : "muted");

  return (
    <div className="space-y-3">
      <h3 className="font-display text-lg font-bold">{d.event.name}, orders</h3>
      {d.tracking.map((m) => {
        const isOpen = open === m.mealName;
        const subs = m.kitchens.flatMap((k) => k.subOrders);
        return (
          <Card key={m.mealName}>
            <button onClick={() => setOpen(isOpen ? null : m.mealName)} aria-expanded={isOpen} className="flex w-full items-center gap-3 p-4 text-left">
              <span className="tnum w-20 shrink-0 font-display text-lg font-bold">{fmtClock(m.time)}</span>
              <span className="flex-1">
                <span className="block font-semibold">{m.mealName}</span>
                <span className="block text-sm text-ink-3">
                  {m.status === "scheduled" ? `orders go in ${fmtDay(m.scheduledAt)}` : `${subs.filter((s) => s.swiggyOrderId).length}/${subs.length} orders placed`}
                </span>
              </span>
              <Badge tone={tone(m.status)} className="capitalize">
                {m.status}
              </Badge>
              <ChevronDown className={cn("size-5 text-ink-3 transition-transform", isOpen && "rotate-180")} aria-hidden />
            </button>
            {isOpen && (
              <div className="space-y-3 border-t border-line p-4">
                {m.kitchens.map((k) => (
                  <div key={k.restaurantName}>
                    <p className="text-sm font-semibold">{k.restaurantName}</p>
                    <ul className="mt-1 space-y-1 text-sm">
                      {k.subOrders.map((s, i) => (
                        <li key={s.id} className="flex justify-between gap-2 rounded-lg bg-paper px-3 py-2">
                          <span className="min-w-0 truncate">
                            #{i + 1} {s.items}
                          </span>
                          <span className="tnum shrink-0 text-ink-3">
                            {s.toPay !== null ? inr(s.toPay) : ""} · {s.swiggyOrderId ? (s.etaText ?? s.status) : "scheduled"}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
                {demo && (
                  <Button size="sm" variant="outline" disabled={!!busy} onClick={() => jump(m.mealName, m.time)}>
                    <Clock3 className="size-4" aria-hidden /> {busy === m.mealName ? "…" : `Demo: jump to ${fmtClock(m.time)}`}
                  </Button>
                )}
              </div>
            )}
          </Card>
        );
      })}
      {demo && (
        <Button variant="ghost" size="sm" onClick={() => jump("real", null)} disabled={!!busy}>
          Back to real time
        </Button>
      )}
    </div>
  );
}
