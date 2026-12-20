"use client";
import { CheckCircle2, Link2, PlugZap, ShieldCheck, Unplug } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { postJSON, useLiveUrl } from "@/hooks/use-live";
import { Badge, Button, Card, DietDot } from "./ui";

type Status = { connected: boolean; canRefresh: boolean; expiresAt: string | null; connectedBy: string | null; lastError: string | null; endpoint: string; mode: "demo" | "live"; realOrders: boolean; canManage: boolean };
type Check = { tools: string[]; addresses: { label: string; isDefault: boolean }[]; restaurants: { id: string; name: string; cuisines: string[]; deliveryTimeMins?: number; tags: string[] }[] };

/** Ops card: connect the batch owner's Swiggy account (OAuth) and run a read-only live check. */
export function SwiggyConnection() {
  return (
    <Suspense fallback={null}>
      <Inner />
    </Suspense>
  );
}

function Inner() {
  const params = useSearchParams();
  const flash = params.get("swiggy");
  const { data: s, refresh } = useStatus();
  const [check, setCheck] = useState<Check | null>(null);
  const [busy, setBusy] = useState<"check" | "disconnect" | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const run = async (what: "check" | "disconnect") => {
    setBusy(what);
    setErr(null);
    try {
      if (what === "check") setCheck(await postJSON<Check>("/api/swiggy/check", {}));
      else {
        await postJSON("/api/swiggy/disconnect");
        setCheck(null);
        await refresh();
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-lg font-bold">Swiggy connection</h3>
          <p className="text-sm text-ink-3">Batch owner&apos;s account on the Food MCP</p>
        </div>
        {s && <Badge tone={s.connected ? "ok" : "muted"}>{s.connected ? "Connected" : "Not connected"}</Badge>}
      </div>

      {flash === "connected" && <p className="mt-3 rounded-lg bg-green-50 px-3 py-2 text-sm text-ok">Swiggy account connected.</p>}
      {flash === "error" && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-danger">{params.get("msg") ?? "Swiggy login failed."}</p>}

      {s && (
        <dl className="mt-3 space-y-1.5 text-sm">
          <Row k="App runs on">{s.mode === "live" ? "Live Swiggy" : "Demo data"}</Row>
          <Row k="Real orders">{s.realOrders ? <span className="font-semibold text-danger">Allowed</span> : "Off (safe)"}</Row>
          {s.connected && s.expiresAt && <Row k="Token">{s.canRefresh ? "auto-refreshes" : `until ${new Date(s.expiresAt).toLocaleDateString("en-IN")}`}</Row>}
        </dl>
      )}

      {s?.canManage ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {!s.connected ? (
            <a href="/api/swiggy/connect" className="inline-flex h-11 items-center gap-2 rounded-lg bg-ink px-4 text-[15px] font-semibold text-white hover:bg-black">
              <Link2 className="size-4" aria-hidden /> Connect Swiggy
            </a>
          ) : (
            <>
              <Button onClick={() => run("check")} disabled={!!busy}>
                <PlugZap className="size-4" aria-hidden /> {busy === "check" ? "Checking…" : "Live check"}
              </Button>
              <Button variant="outline" onClick={() => run("disconnect")} disabled={!!busy}>
                <Unplug className="size-4" aria-hidden /> Disconnect
              </Button>
            </>
          )}
        </div>
      ) : (
        s && (
          <p className="mt-4 flex gap-2 rounded-lg bg-paper p-3 text-sm text-ink-2">
            <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
            Only an ops user signed in with email can connect or test the Swiggy account. On this public demo everything runs on demo data.
          </p>
        )
      )}

      {err && <p className="mt-3 text-sm text-danger">{err}</p>}

      {check && (
        <div className="mt-4 space-y-3 border-t border-line pt-4 text-sm">
          <p className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="size-4 text-ok" aria-hidden /> Live: {check.tools.length} Food tools, {check.addresses.length} saved addresses
          </p>
          <p className="text-ink-3">Delivering to: {check.addresses.find((a) => a.isDefault)?.label ?? "—"} (labels only; addresses stay on the server)</p>
          {check.restaurants.length ? (
            <ul className="space-y-1.5">
              {check.restaurants.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-2">
                    {r.tags.includes("veg") && <DietDot veg />}
                    <span className="truncate">{r.name}</span>
                  </span>
                  {r.deliveryTimeMins ? <span className="tnum shrink-0 text-ink-3">{r.deliveryTimeMins} min</span> : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-ink-3">No open restaurants right now for that address.</p>
          )}
          <p className="text-xs text-ink-3">Read-only: tools/list, get_addresses, search_restaurants. Nothing was ordered.</p>
        </div>
      )}
    </Card>
  );
}

function useStatus() {
  const r = useLiveUrl<Status>("/api/swiggy/status", 60_000);
  return { data: r.data, refresh: r.refresh };
}

function Row({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-ink-3">{k}</dt>
      <dd className="text-right font-medium">{children}</dd>
    </div>
  );
}
