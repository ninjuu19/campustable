"use client";
import { DishThumb, FoodPhoto, dishFor } from "@/components/food-photo";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Check, ChevronRight, Minus, PackageCheck, Plus, Sparkles, Timer } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { AppShell, ErrorState, RoleGate } from "@/components/app-shell";
import { Badge, Button, Card, DietDot, Skeleton, cn } from "@/components/ui";
import { postJSON, useLive } from "@/hooks/use-live";
import { countdown, fmtClock, inr, MEAL_LABEL } from "@/lib/format";

type StudentData = {
  hostel: { name: string } | null;
  menu: { id: string; meal: string; items: string[]; mealTime: string; cutoffAt: string; slotId: string | null; slotStatus: string | null; isOpen: boolean } | null;
  orders: { id: string; itemName: string; restaurantName: string; price: number; qty: number; isVeg: boolean; status: string; createdAt: string }[];
  pickup: { code: string; shelf: number | null; status: string; etaText: string | null; swiggyStatus: string | null; batchStatus: string | null; scheduledAt: string | null } | null;
  dropLabel: string;
  now: string;
  receivedAt?: number;
};

type Suggestion = { restaurantId: string; restaurantName: string; menuItemId: string; name: string; price: number; isVeg: boolean; reason: string };

type Step = "tonight" | "suggest" | "review" | "pickup";

/** Server-time clock (follows the demo clock), ticking every second. */
function useServerNow(d: { now: string; receivedAt?: number }) {
  const [tick, setTick] = useState(() => d.receivedAt ?? 0);
  useEffect(() => {
    const id = setInterval(() => setTick(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const base = new Date(d.now).getTime();
  return d.receivedAt ? base + Math.max(0, tick - d.receivedAt) : base;
}

export default function StudentPage() {
  const live = useLive<StudentData>("student");
  const d = live.data;
  const [step, setStep] = useState<Step | null>(null);
  const current: Step = step ?? (d?.orders.length ? "pickup" : "tonight");

  return (
    <AppShell
      meta={live.meta}
      tone="mess"
      title="Mess top-up"
      sub={d?.menu ? `${d.hostel?.name ?? "Your hostel"} · ${MEAL_LABEL[d.menu.meal]} ${fmtClock(d.menu.mealTime)}` : "Add a protein or shake to tonight's mess"}
    >
      {live.loading && !d ? (
        <LoadingCards />
      ) : live.error && !d ? (
        <RoleGate need="student" error={live.error} status={live.status} />
      ) : !d?.menu ? (
        <EmptyMenu />
      ) : (
        <AnimatePresence mode="wait">
          <motion.div key={current} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.18 }}>
            {current === "tonight" && <Tonight d={d} onNext={() => setStep(d.orders.length ? "pickup" : "suggest")} />}
            {current === "suggest" && <Suggest d={d} onBack={() => setStep("tonight")} onDone={() => { live.refresh(); setStep("pickup"); }} />}
            {current === "pickup" && <Pickup d={d} onAddMore={() => setStep("suggest")} onBack={() => setStep("tonight")} />}
          </motion.div>
        </AnimatePresence>
      )}
    </AppShell>
  );
}

function LoadingCards() {
  return (
    <div className="space-y-3" aria-busy>
      <Skeleton className="h-48" />
      <Skeleton className="h-24" />
    </div>
  );
}

function EmptyMenu() {
  return (
    <Card className="p-6 text-center">
      <p className="font-display text-lg font-bold">No mess menu yet today</p>
      <p className="mt-1 text-sm text-ink-3">The mess committee hasn&apos;t entered today&apos;s menu. Add-ons open once they do.</p>
    </Card>
  );
}

function CutoffChip({ cutoffAt, nowMs, open }: { cutoffAt: string; nowMs: number; open: boolean }) {
  const left = new Date(cutoffAt).getTime() - nowMs;
  if (!open || left <= 0) return <Badge tone="muted">Slot closed</Badge>;
  return (
    <Badge tone="brand" className="tnum">
      <Timer className="size-3.5" aria-hidden />
      Order by {fmtClock(cutoffAt)} · {countdown(left)}
    </Badge>
  );
}

/* 1 — Tonight's mess */
function Tonight({ d, onNext }: { d: StudentData; onNext: () => void }) {
  const nowMs = useServerNow(d);
  const m = d.menu!;
  const open = m.isOpen && new Date(m.cutoffAt).getTime() > nowMs;
  return (
    <div className="space-y-4">
      <Card className="overflow-hidden">
        <FoodPhoto dish={dishFor(m.items.join(" ")) ?? "mess-thali"} sizes="(min-width: 640px) 576px, 100vw" className="aspect-[16/7] rounded-none shadow-none" />
        <div className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-xl font-bold">Tonight&apos;s mess</h2>
          <CutoffChip cutoffAt={m.cutoffAt} nowMs={nowMs} open={m.isOpen} />
        </div>
        <ul className="mt-4 flex flex-wrap gap-2" aria-label="Menu items">
          {m.items.map((i) => (
            <li key={i} className="rounded-full bg-paper px-3.5 py-1.5 text-[15px] font-semibold capitalize">
              {i}
            </li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-ink-3">Menu entered by mess committee</p>
        </div>
      </Card>
      {d.orders.length > 0 ? (
        <Button size="lg" onClick={onNext}>
          <PackageCheck className="size-5" aria-hidden /> View my pickup code
        </Button>
      ) : open ? (
        <Button size="lg" onClick={onNext}>
          <Sparkles className="size-5" aria-hidden /> See what to add <ChevronRight className="size-5" aria-hidden />
        </Button>
      ) : (
        <Button size="lg" variant="outline" disabled>
          Slot closed — see you tomorrow
        </Button>
      )}
    </div>
  );
}

/* 2 + 3 — AI suggests → pre-order */
function Suggest({ d, onBack, onDone }: { d: StudentData; onBack: () => void; onDone: () => void }) {
  const nowMs = useServerNow(d);
  const [data, setData] = useState<{ headline: string; suggestions: Suggestion[] } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [pick, setPick] = useState<Suggestion | null>(null);
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const open = d.menu!.isOpen && new Date(d.menu!.cutoffAt).getTime() > nowMs;

  useEffect(() => {
    fetch("/api/topup/suggestions", { cache: "no-store" })
      .then(async (r) => (r.ok ? setData(await r.json()) : setErr((await r.json()).error)))
      .catch(() => setErr("Couldn't load suggestions"));
  }, []);

  const confirm = async () => {
    if (!pick) return;
    setBusy(true);
    setErr(null);
    try {
      const res = await postJSON<{ order: { createdAt: string } }>("/api/topup/order", { menuItemId: pick.menuItemId, qty });
      setDone(res.order.createdAt);
      setTimeout(onDone, 1400);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't place the pre-order");
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <Card className="grid place-items-center gap-3 p-10 text-center">
        <motion.span initial={{ scale: 0.6 }} animate={{ scale: 1 }} className="grid size-16 place-items-center rounded-full bg-green-50 text-ok">
          <Check className="size-8" aria-hidden />
        </motion.span>
        <p className="font-display text-xl font-bold">Confirmed {fmtClock(done)}</p>
        <p className="text-sm text-ink-3">We&apos;ll batch it with your hostel at {fmtClock(d.menu!.cutoffAt)}.</p>
      </Card>
    );
  }

  if (pick) {
    return (
      <div className="space-y-4">
        <BackLink onClick={() => setPick(null)} label="Change add-on" />
        <Card className="divide-y divide-line">
          <div className="p-5">
            <p className="text-sm text-ink-3">Your add-on</p>
            <div className="mt-1 flex items-center gap-2">
              <DietDot veg={pick.isVeg} />
              <p className="font-display text-xl font-bold">
                {pick.name} · <span className="tnum">{inr(pick.price * qty)}</span>
              </p>
            </div>
            <p className="mt-1 text-sm text-ink-3">from {pick.restaurantName}</p>
          </div>
          <div className="flex items-center justify-between p-5">
            <span className="text-sm font-medium">Quantity</span>
            <Stepper value={qty} onChange={setQty} />
          </div>
          <div className="p-5 text-sm">
            <p>
              <span className="text-ink-3">Drop:</span> <span className="font-semibold">{d.dropLabel}</span>
            </p>
            <p className="mt-1 text-ink-3">Pay at the rack · cash on delivery</p>
          </div>
        </Card>
        {err && <ErrorState message={err} />}
        <Button size="lg" onClick={confirm} disabled={busy || !open}>
          {open ? (busy ? "Confirming…" : `Confirm · ${inr(pick.price * qty)}`) : "Slot closed — see you tomorrow"}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <BackLink onClick={onBack} label="Tonight's mess" />
      <div>
        <h2 className="font-display text-2xl font-extrabold">{data?.headline ?? "Add some protein?"}</h2>
        <p className="mt-1 text-sm text-ink-3">Picked to go with {d.menu!.items.join(", ").toLowerCase()} tonight</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Badge tone="ink">
            <Sparkles className="size-3.5" aria-hidden /> AI suggestions
          </Badge>
          <CutoffChip cutoffAt={d.menu!.cutoffAt} nowMs={nowMs} open={d.menu!.isOpen} />
        </div>
      </div>
      {err && <ErrorState message={err} />}
      {!data && !err && (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      )}
      {data && data.suggestions.length === 0 && <Card className="p-5 text-sm text-ink-3">No nearby kitchens are open right now.</Card>}
      <ul className="space-y-3">
        {data?.suggestions.map((s) => (
          <li key={s.menuItemId}>
            <button
              disabled={!open}
              onClick={() => {
                setPick(s);
                setQty(1);
              }}
              className="group w-full rounded-[var(--radius-card)] border border-line bg-card p-4 text-left transition-colors duration-150 hover:border-ink disabled:opacity-60 disabled:hover:border-line"
            >
              <div className="flex items-start gap-3">
                <DishThumb name={s.name} className="size-16" />
                <DietDot veg={s.isVeg} className="mt-1" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="font-semibold">{s.name}</p>
                    <p className="tnum font-display text-lg font-bold">{inr(s.price)}</p>
                  </div>
                  <p className="text-sm text-ink-3">{s.restaurantName}</p>
                  <p className="mt-1.5 text-sm text-ink-2">{s.reason}</p>
                </div>
                <ChevronRight className="mt-0.5 size-5 shrink-0 text-ink-3 transition-transform group-hover:translate-x-0.5 group-hover:text-ink" aria-hidden />
              </div>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Stepper({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <div className="flex items-center gap-1 rounded-full bg-paper p-1">
      <button aria-label="Fewer" onClick={() => onChange(Math.max(1, value - 1))} className="grid size-9 place-items-center rounded-full bg-card shadow-[0_1px_3px_rgb(0_0_0/0.12)] disabled:opacity-40 disabled:shadow-none" disabled={value <= 1}>
        <Minus className="size-4" />
      </button>
      <span className="tnum w-6 text-center font-semibold" aria-live="polite">
        {value}
      </span>
      <button aria-label="More" onClick={() => onChange(Math.min(3, value + 1))} className="grid size-9 place-items-center rounded-full bg-card shadow-[0_1px_3px_rgb(0_0_0/0.12)] disabled:opacity-40 disabled:shadow-none" disabled={value >= 3}>
        <Plus className="size-4" />
      </button>
    </div>
  );
}

function BackLink({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button onClick={onClick} className="inline-flex items-center gap-1 text-sm font-semibold text-ink-3 hover:text-ink">
      <ArrowLeft className="size-4" aria-hidden /> {label}
    </button>
  );
}

/* 4 — Pick up at dinner */
const STEPS = [
  { key: "confirmed", label: "Pre-ordered" },
  { key: "batched", label: "Kitchen has exact count" },
  { key: "placed", label: "Cooking" },
  { key: "on_the_way", label: "On the way" },
  { key: "on_rack", label: "On the rack" },
];

function Pickup({ d, onAddMore, onBack }: { d: StudentData; onAddMore: () => void; onBack: () => void }) {
  const nowMs = useServerNow(d);
  const p = d.pickup!;
  const idx = STEPS.findIndex((s) => s.key === p.status);
  const headline = useMemo(() => {
    if (p.status === "on_rack") return "Ready on the rack";
    if (p.etaText) return p.etaText;
    if (p.status === "batched") return p.batchStatus === "awaiting_confirmation" ? "Batch awaiting committee confirmation" : `Order goes in at ${p.scheduledAt ? fmtClock(p.scheduledAt) : "—"}`;
    return `Batching at ${fmtClock(d.menu!.cutoffAt)}`;
  }, [p, d.menu]);
  const open = d.menu!.isOpen && new Date(d.menu!.cutoffAt).getTime() > nowMs;

  return (
    <div className="space-y-4">
      <BackLink onClick={onBack} label="Tonight's mess" />
      <div className="ticket shadow-[var(--shadow-lift)]">
        <div className="px-6 pb-6 pt-5">
          <p className={cn("text-sm font-semibold", p.status === "on_rack" ? "text-ok" : "text-brand-700")} aria-live="polite">
            {headline}
          </p>
          <p className="mt-1 font-display text-xl font-bold">
            Pickup rack{p.shelf ? `, shelf ${p.shelf}` : ""} · {d.dropLabel}
          </p>
        </div>
        <div className="ticket-perf mx-6" />
        <div className="px-6 pb-6 pt-5 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-3">Pickup code</p>
          <p className="tnum mt-1 font-display text-[72px] font-extrabold leading-none tracking-[0.12em]" aria-label={`Pickup code ${p.code.split("").join(" ")}`}>
            {p.code}
          </p>
          <p className="mt-2 text-sm text-ink-3">Show this at the mess door · {MEAL_LABEL[d.menu!.meal]} {fmtClock(d.menu!.mealTime)}</p>
        </div>
      </div>

      <Card className="p-5">
        <ol className="space-y-3" aria-label="Order status">
          {STEPS.map((s, i) => {
            const done = i <= idx;
            return (
              <li key={s.key} className="flex items-center gap-3">
                <span className={cn("grid size-6 place-items-center rounded-full border-2", done ? "border-brand-500 bg-brand-500 text-ink" : "border-line text-transparent")}>
                  <Check className="size-3.5" aria-hidden />
                </span>
                <span className={cn("text-[15px]", done ? "font-semibold" : "text-ink-3")}>{s.label}</span>
                {i === idx && <span className="sr-only">(current)</span>}
              </li>
            );
          })}
        </ol>
      </Card>

      <Card className="divide-y divide-line">
        {d.orders.map((o) => (
          <div key={o.id} className="flex items-center gap-3 p-4">
            <DietDot veg={o.isVeg} />
            <div className="flex-1">
              <p className="font-medium">
                {o.itemName} {o.qty > 1 && <span className="text-ink-3">× {o.qty}</span>}
              </p>
              <p className="text-xs text-ink-3">
                {o.restaurantName} · confirmed {fmtClock(o.createdAt)}
              </p>
            </div>
            <p className="tnum font-semibold">{inr(o.price * o.qty)}</p>
          </div>
        ))}
      </Card>
      {open && d.orders.length < 3 && (
        <Button variant="outline" size="lg" onClick={onAddMore}>
          <Plus className="size-4" aria-hidden /> Add another
        </Button>
      )}
    </div>
  );
}
