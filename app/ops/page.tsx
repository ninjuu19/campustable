"use client";
import { ArrowRight, Clock3, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { AppShell, RoleGate } from "@/components/app-shell";
import { SwiggyConnection } from "@/components/swiggy-connection";
import { Badge, Button, Card, Skeleton, cn } from "@/components/ui";
import { postJSON, useLive } from "@/hooks/use-live";
import { fmtClock, fmtWeekday, inr, MEAL_LABEL } from "@/lib/format";

type OpsData = {
  hostel: string;
  meal: string | null;
  stats: { addOns: number; kitchens: number; swiggyOrders: number; placed: number; dropPoints: number; riderTripsEstimate: number };
  slotStatus: string | null;
  awaitingConfirmation: boolean;
  nextEvent: { name: string; startsAt: string; drops: number } | null;
  timeline: { at: string | null; label: string }[];
  batches: { id: string; restaurantName: string; shelf: number | null; status: string; addOns: number; total: number; subOrders: { id: string; toPay: number | null; status: string; swiggyOrderId: string | null; etaText: string | null }[] }[];
  log: { at: string; kind: string; message: string }[];
  now: string;
};

const PRESETS = ["15:59", "16:00", "19:30", "19:50"];
const label12 = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h >= 12 ? "pm" : "am"}`;
};

export default function OpsPage() {
  const live = useLive<OpsData>("ops", 4000);
  const d = live.data;
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const jump = async (time: string | null) => {
    setBusy(time ?? "real");
    setErr(null);
    try {
      await postJSON("/api/ops/clock", { time });
      await live.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Clock change failed");
    } finally {
      setBusy(null);
    }
  };
  const reset = async () => {
    if (!confirm("Reset all demo data for today? This clears tonight's orders and batches.")) return;
    setBusy("reset");
    try {
      await postJSON("/api/ops/reset");
      await live.refresh();
    } finally {
      setBusy(null);
    }
  };

  return (
    <AppShell
      meta={live.meta}
      tone="ops"
      width="wide"
      title={d ? `${d.hostel}, tonight${d.meal ? ` · ${MEAL_LABEL[d.meal]}` : ""}` : "Ops dashboard"}
      sub="Add-ons, kitchen batches and Swiggy orders for the evening, on one board."
      aside={d && <p className="tnum text-sm font-semibold text-ink">Now {fmtClock(d.now)}</p>}
    >
      {live.loading && !d ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-32" />)}
        </div>
      ) : live.error && !d ? (
        <RoleGate need="ops" error={live.error} status={live.status} />
      ) : d ? (
        <div className="space-y-5">
          {live.meta?.swiggyMode === "demo" && (
            <Card className="flex flex-wrap items-center gap-2 p-3">
              <span className="flex items-center gap-1.5 px-1 text-sm font-semibold">
                <Clock3 className="size-4 text-brand-700" aria-hidden /> Demo clock
              </span>
              {PRESETS.map((t) => (
                <Button key={t} size="sm" variant={live.meta?.demoClock && fmtClock(live.meta.demoClock) === label12(t) ? "dark" : "outline"} disabled={!!busy} onClick={() => jump(t)} className="tnum">
                  {busy === t ? "Moving…" : label12(t)}
                </Button>
              ))}
              <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => jump(null)}>
                Real time
              </Button>
              <span className="flex-1" />
              <Button size="sm" variant="ghost" disabled={!!busy} onClick={reset}>
                <RotateCcw className="size-4" aria-hidden /> Reset demo
              </Button>
            </Card>
          )}
          {err && <p className="text-sm text-danger">{err}</p>}

          <section className="grid grid-cols-2 gap-3 md:grid-cols-4" aria-label="Tonight in numbers">
            <Tile n={d.stats.addOns} label="add-ons ordered" />
            <Tile n={d.stats.kitchens} label="kitchens cooking to count" />
            <Tile n={d.stats.swiggyOrders} label={`Swiggy orders${d.stats.swiggyOrders ? " (after ₹1,000 split)" : " — after cutoff"}`} sub={d.stats.swiggyOrders ? `${d.stats.placed} placed` : undefined} />
            <Tile n={d.stats.dropPoints} label="drop point" sub={`≈ ${d.stats.riderTripsEstimate} rider trips (estimate)`} />
          </section>

          {d.awaitingConfirmation && (
            <Card className="flex flex-wrap items-center justify-between gap-3 border-brand-500 p-4">
              <p className="text-sm">
                <span className="font-semibold">Batches are waiting for the mess committee&apos;s confirmation.</span> Nothing is placed until they confirm.
              </p>
              <Link href="/committee" className="inline-flex items-center gap-1 text-sm font-semibold text-ink underline underline-offset-4">
                Review as committee <ArrowRight className="size-4" aria-hidden />
              </Link>
            </Card>
          )}

          <Card className="p-5">
            <h2 className="font-display text-xl font-bold">The evening</h2>
            <ol className="mt-4 grid grid-cols-2 gap-y-4 sm:grid-cols-3 md:grid-cols-6">
              {d.timeline.map((s) => {
                const past = s.at ? new Date(s.at) <= new Date(d.now) : false;
                return (
                  <li key={s.label} className="relative pr-3">
                    <div className={cn("h-1.5 rounded-full", past ? "bg-brand-500" : "bg-line")} />
                    <p className={cn("tnum mt-2 font-display text-lg font-bold", !past && "text-ink-3")}>{s.at ? fmtClock(s.at) : "—"}</p>
                    <p className="text-sm text-ink-3">{s.label}</p>
                  </li>
                );
              })}
            </ol>
          </Card>

          <div className="grid items-start gap-5 lg:grid-cols-[1.4fr_1fr]">
            <Card className="p-5">
              <h2 className="font-display text-xl font-bold">Kitchen batches</h2>
              {d.batches.length === 0 ? (
                <div className="mt-3 rounded-xl bg-stone p-4 text-sm">
                  <p className="font-semibold text-ink">
                    {d.stats.addOns} add-ons are waiting for the cutoff at {d.timeline[0]?.at ? fmtClock(d.timeline[0].at) : "4 pm"}.
                  </p>
                  <p className="mt-1 text-ink-2">
                    Then each kitchen&apos;s add-ons become one batch, split into Swiggy orders of ₹1,000 or less.
                    {live.meta?.swiggyMode === "demo" && " To see it now, move the demo clock to 4:00 pm."}
                  </p>
                </div>
              ) : (
                <ul className="mt-3 space-y-3">
                  {d.batches.map((b) => (
                    <li key={b.id} className="rounded-xl border border-line p-4">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-semibold">{b.restaurantName}</p>
                        <Badge tone={b.status === "delivered" ? "ok" : b.status === "awaiting_confirmation" ? "warn" : "brand"}>{b.status.replace(/_/g, " ")}</Badge>
                      </div>
                      <p className="text-sm text-ink-3">
                        {b.addOns} add-ons · shelf {b.shelf} · {inr(b.total)}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {b.subOrders.map((s, i) => (
                          <span key={s.id} className="tnum rounded-full bg-paper px-2.5 py-1 text-xs font-medium">
                            #{i + 1} {s.toPay !== null ? inr(s.toPay) : ""} · {s.swiggyOrderId ? s.status.replace("_", " ").toLowerCase() : "pending"}
                          </span>
                        ))}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <div className="space-y-5">
              {d.nextEvent && (
                <Card className="p-5">
                  <p className="text-sm text-ink-3">Next event</p>
                  <p className="font-display text-lg font-bold">
                    {fmtWeekday(d.nextEvent.startsAt)}: {d.nextEvent.name} — {d.nextEvent.drops} timed drops
                  </p>
                </Card>
              )}
              <SwiggyConnection />
              <Card className="p-5">
                <h2 className="font-display text-xl font-bold">Activity</h2>
                <ul className="mt-2 max-h-72 space-y-2 overflow-auto text-sm">
                  {d.log.length === 0 && <li className="text-ink-3">Nothing yet.</li>}
                  {d.log.map((l, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="tnum shrink-0 text-ink-3">{fmtClock(l.at)}</span>
                      <span>{l.message}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            </div>
          </div>
        </div>
      ) : null}
    </AppShell>
  );
}

function Tile({ n, label, sub }: { n: number; label: string; sub?: string }) {
  return (
    <Card className="p-5">
      <p className="tnum font-display text-4xl font-extrabold leading-none">{n}</p>
      <p className="mt-2 text-sm font-medium text-ink-2">{label}</p>
      {sub && <p className="mt-0.5 text-xs text-ink-3">{sub}</p>}
    </Card>
  );
}
