"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export type Meta = {
  swiggyMode: "demo" | "live";
  store: "firebase" | "memory";
  demoClock: string | null;
  viewer: { profileId: string; role: string; name: string; via: "auth" | "demo" } | null;
};

type State<T> = { meta?: Meta; data?: T; error?: string; status?: number };

/**
 * Live screen state: refetches when the server bumps the Firestore "live/ping" doc, with
 * a light poll as fallback. (Swiggy tracking itself is polled server-side,
 * never faster than every 10 s.)
 */
export function useLive<T>(view: "student" | "committee" | "ops" | "me", pollMs = 5000) {
  return useLiveUrl<T>(`/api/state?view=${view}`, pollMs);
}

/** Same as useLive for any JSON endpoint returning { meta, data }. */
export function useLiveUrl<T>(url: string, pollMs = 5000) {
  const [state, setState] = useState<State<T>>({});
  const [loading, setLoading] = useState(true);
  const inflight = useRef(false);

  const refresh = useCallback(async () => {
    // a hidden tab doesn't poll; it refreshes the moment it's shown again
    if (inflight.current || (typeof document !== "undefined" && document.hidden)) return;
    inflight.current = true;
    try {
      const res = await fetch(url, { cache: "no-store" });
      const json = await res.json();
      // stamp arrival time so screens can tick the server (demo) clock forward locally
      if (res.ok && json.data && typeof json.data === "object") json.data.receivedAt = Date.now();
      setState(res.ok ? json : { error: json.error ?? "Something went wrong", status: res.status });
    } catch {
      setState((s) => ({ ...s, error: "You're offline — retrying…" }));
    } finally {
      inflight.current = false;
      setLoading(false);
    }
  }, [url]);

  // With the Firestore listener pushing changes, the poll is only a slow safety net.
  const useFirestore = state.meta?.store === "firebase";
  const every = useFirestore ? Math.max(pollMs, 30_000) : pollMs;
  useEffect(() => {
    const first = setTimeout(refresh, 0);
    const id = setInterval(refresh, every);
    const onShow = () => {
      if (!document.hidden) refresh();
    };
    document.addEventListener("visibilitychange", onShow);
    return () => {
      clearTimeout(first);
      clearInterval(id);
      document.removeEventListener("visibilitychange", onShow);
    };
  }, [refresh, every]);

  // Instant refresh via Firestore, loaded only when the server uses it and after first paint
  useEffect(() => {
    if (!useFirestore) return;
    let unsub: (() => void) | undefined;
    let cancelled = false;
    const start = () =>
      import("@/lib/firebase/live").then(({ subscribeLive }) => {
        if (!cancelled) unsub = subscribeLive(refresh);
      });
    const idle = typeof window.requestIdleCallback === "function" ? window.requestIdleCallback(start, { timeout: 3000 }) : window.setTimeout(start, 1500);
    return () => {
      cancelled = true;
      if (typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(idle);
      else clearTimeout(idle);
      unsub?.();
    };
  }, [useFirestore, refresh]);

  return { ...state, loading, refresh };
}

export async function postJSON<T = unknown>(url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body ?? {}) });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? "Request failed");
  return json as T;
}
