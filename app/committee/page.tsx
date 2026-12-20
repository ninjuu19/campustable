"use client";
import { DishThumb } from "@/components/food-photo";
import { CheckCircle2, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { AppShell, ErrorState, RoleGate } from "@/components/app-shell";
import { SwiggyConnection } from "@/components/swiggy-connection";
import { Badge, Button, Card, Segmented, Skeleton, cn, fieldClass } from "@/components/ui";
import { postJSON, useLive } from "@/hooks/use-live";
import { fmtClock, inr, MEAL_LABEL } from "@/lib/format";

type Sub = { id: string; key: string; items: { name: string; quantity: number; price: number }[]; itemTotal: number; toPay: number | null; swiggyOrderId: string | null; status: string; etaText: string | null; error: string | null };
type BatchV = { id: string; restaurantName: string; shelf: number | null; status: string; scheduledAt: string; confirmedAt: string | null; addOns: number; subOrders: Sub[]; total: number };
type CommitteeData = {
  hostel: { id: string; name: string; shelves: number } | null;
  menu: { meal: string; items: string[]; mealTime: string; cutoffAt: string; slotId: string | null; slotStatus: string | null; isOpen: boolean } | null;
  addOnCount: number;
  addOnTotal: number;
  items: { name: string; restaurant: string; qty: number; price: number }[];
  batches: BatchV[];
  awaitingConfirmation: boolean;
  dropLabel: string;
  swiggyConnected: boolean;
};

const toHHMM = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));

export default function CommitteePage() {
  const live = useLive<CommitteeData>("committee");
  const d = live.data;
  return (
    <AppShell
      meta={live.meta}
      tone="committee"
      width="medium"
      title={d?.hostel ? `${d.hostel.name} committee` : "Mess committee"}
      sub="Set today's menu and cutoff, watch add-ons come in, confirm the batch."
    >
      {live.loading && !d ? (
        <Skeleton className="h-64" />
      ) : live.error && !d ? (
        <RoleGate need="committee" error={live.error} status={live.status} />
      ) : d ? (
        <div className="space-y-5">
          <MenuForm d={d} onSaved={live.refresh} />
          <LiveCount d={d} />
          {d.batches.length > 0 && <BatchReview d={d} onConfirmed={live.refresh} />}
          <SwiggyConnection />
        </div>
      ) : null}
    </AppShell>
  );
}

function MenuForm({ d, onSaved }: { d: CommitteeData; onSaved: () => void }) {
  const [meal, setMeal] = useState(d.menu?.meal ?? "dinner");
  const [items, setItems] = useState(d.menu?.items.join(", ") ?? "");
  const [mealTime, setMealTime] = useState(d.menu ? toHHMM(d.menu.mealTime) : "20:00");
  const [cutoff, setCutoff] = useState(d.menu ? toHHMM(d.menu.cutoffAt) : "16:00");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const locked = Boolean(d.menu && meal === d.menu.meal && d.menu.slotStatus && d.menu.slotStatus !== "open");

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const list = items.split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
      await postJSON("/api/committee/menu", { meal, items: list, mealTime, cutoff });
      setMsg({ ok: true, text: "Menu saved — students see it now" });
      onSaved();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : "Couldn't save" });
    } finally {
      setBusy(false);
    }
  };

  const field = fieldClass;
  return (
    <Card className="p-5">
      <form onSubmit={save} className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold">Today&apos;s menu</h2>
          {locked && <Badge tone="muted">Slot closed</Badge>}
        </div>
        <Segmented
          label="Meal"
          value={meal as "breakfast" | "lunch" | "dinner"}
          onChange={setMeal}
          options={(["breakfast", "lunch", "dinner"] as const).map((m) => [m, MEAL_LABEL[m]] as const)}
        />
        <label className="block">
          <span className="text-sm font-medium">Items (comma or new line)</span>
          <textarea value={items} onChange={(e) => setItems(e.target.value)} disabled={locked} rows={2} className={cn(field, "h-auto py-2")} placeholder="Rajma, rice, roti" required />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="text-sm font-medium">Meal time</span>
            <input type="time" value={mealTime} onChange={(e) => setMealTime(e.target.value)} disabled={locked} className={cn(field, "tnum")} required />
          </label>
          <label className="block">
            <span className="text-sm font-medium">Order cutoff</span>
            <input type="time" value={cutoff} onChange={(e) => setCutoff(e.target.value)} disabled={locked} className={cn(field, "tnum")} required />
          </label>
        </div>
        {msg && <p className={cn("text-sm", msg.ok ? "text-ok" : "text-danger")} role="status">{msg.text}</p>}
        <Button type="submit" disabled={busy || locked} className="w-full">
          {busy ? "Saving…" : "Save menu"}
        </Button>
      </form>
    </Card>
  );
}

function LiveCount({ d }: { d: CommitteeData }) {
  return (
    <Card className="p-5">
      <div className="flex items-baseline justify-between">
        <h2 className="font-display text-xl font-bold">Live add-ons</h2>
        {d.menu && <span className="text-sm text-ink-3">cutoff {fmtClock(d.menu.cutoffAt)}</span>}
      </div>
      <p className="tnum mt-2 font-display text-4xl font-extrabold">
        {d.addOnCount} <span className="font-sans text-base font-semibold text-ink-3">· {inr(d.addOnTotal)}</span>
      </p>
      {d.items.length === 0 && <p className="mt-2 text-sm text-ink-3">No add-ons yet. Students see the menu as soon as it&apos;s saved.</p>}
      <ul className="mt-3 divide-y divide-line text-sm">
        {d.items.slice(0, 8).map((i) => (
          <li key={i.name} className="flex items-center justify-between gap-3 py-2">
            <DishThumb name={i.name} className="size-10" />
            <span className="min-w-0 flex-1">
              {i.name} <span className="text-ink-3">· {i.restaurant}</span>
            </span>
            <span className="tnum shrink-0 font-semibold">× {i.qty}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function BatchReview({ d, onConfirmed }: { d: CommitteeData; onConfirmed: () => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const subCount = d.batches.reduce((a, b) => a + b.subOrders.length, 0);
  const total = d.batches.reduce((a, b) => a + b.total, 0);
  const confirm = async () => {
    setBusy(true);
    setErr(null);
    try {
      await postJSON("/api/committee/confirm", { slotId: d.menu!.slotId, confirm: true });
      onConfirmed();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't confirm");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card className={cn("p-5", d.awaitingConfirmation && "border-brand-500 ring-2 ring-brand-100")}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold">{d.awaitingConfirmation ? "Review & confirm batch" : "Tonight's batch"}</h2>
          <p className="text-sm text-ink-3">
            {d.batches.length} kitchens · {subCount} Swiggy orders (each ≤ ₹1,000) · {inr(total)} cash on delivery, before offers
          </p>
        </div>
        {!d.awaitingConfirmation && <Badge tone="ok"><CheckCircle2 className="size-3.5" aria-hidden /> Confirmed</Badge>}
      </div>
      <div className="mt-4 space-y-3">
        {d.batches.map((b) => (
          <div key={b.id} className="overflow-hidden rounded-xl border border-line">
            <div className="flex items-center justify-between gap-2 border-b border-line bg-paper px-4 py-2.5">
              <p className="font-semibold">{b.restaurantName}</p>
              <span className="text-xs text-ink-3">
                shelf {b.shelf} · places {fmtClock(b.scheduledAt)}
              </span>
            </div>
            <ul className="divide-y divide-line">
              {b.subOrders.map((s, i) => (
                <li key={s.id} className="px-4 py-2.5 text-sm">
                  <div className="flex justify-between">
                    <span className="font-medium">Order {i + 1}</span>
                    <span className="tnum font-semibold">{s.toPay !== null ? inr(s.toPay) : "—"}</span>
                  </div>
                  <p className="text-ink-3">{s.items.map((it) => `${it.name} × ${it.quantity}`).join(", ")}</p>
                  {s.swiggyOrderId && (
                    <p className="mt-0.5 text-xs text-ok">
                      {s.swiggyOrderId} · {s.etaText ?? s.status}
                    </p>
                  )}
                  {s.error && !s.swiggyOrderId && <p className="mt-0.5 text-xs text-danger">{s.error}</p>}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <p className="mt-4 text-sm">
        <span className="text-ink-3">Drop point:</span> <span className="font-semibold">{d.dropLabel}</span>
      </p>
      {err && <div className="mt-3"><ErrorState message={err} /></div>}
      {d.awaitingConfirmation && (
        <Button size="lg" className="mt-4" onClick={confirm} disabled={busy}>
          <ShieldCheck className="size-5" aria-hidden /> {busy ? "Confirming…" : `Confirm ${subCount} orders · ${inr(total)}`}
        </Button>
      )}
    </Card>
  );
}
