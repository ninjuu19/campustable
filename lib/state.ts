import "server-only";
import { cookies } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import { memoryClaims, type Claims } from "@/lib/core/claims";
import { tick } from "@/lib/core/tick";
import { verifySessionCookie } from "@/lib/auth/session";
import { adminDb, hasFirebaseAdmin } from "@/lib/firebase/admin";
import { getDB, newId, resetDB, withLock } from "@/lib/store";
import { firestoreClaims, loadDB, loadLog, persistDB, pingLive, readAppState, readVersion, reseed, writeAppState, type Snapshot } from "@/lib/store/firestore";
import { buildSeed, DEMO_IDS } from "@/lib/store/seed";
import type { DB, Profile, Role } from "@/lib/store/types";
import { getAdapter } from "@/lib/swiggy";
import { DemoSwiggyAdapter, type DemoPersisted } from "@/lib/swiggy/demo";
import { clockSnapshot, getClockOverride, istAt, istDate, now, setClockOverride } from "@/lib/time";

export type StoreMode = "firebase" | "memory";
/**
 * Firestore's free plan caps reads per day. If it says the quota is used up, the app keeps
 * working from memory (fresh demo data) for a while instead of showing an error page.
 */
const fsg = globalThis as unknown as { __fsDownUntil?: number; __fsCache?: { version: string; at: number; db: DB; snap: Snapshot } };
const QUOTA_BACKOFF_MS = 10 * 60_000;
const isQuotaError = (e: unknown) => {
  const err = e as { code?: number; message?: string };
  return err?.code === 8 || /RESOURCE_EXHAUSTED|quota/i.test(String(err?.message ?? ""));
};
const firestoreDown = () => (fsg.__fsDownUntil ?? 0) > Date.now();
export const storeMode = (): StoreMode => (hasFirebaseAdmin() && !firestoreDown() ? "firebase" : "memory");

/** Reuse this instance's copy of the data while nobody has written since; reload at least once a minute. */
const CACHE_MAX_AGE_MS = 60_000;

export type Ctx = { db: DB; claims: Claims; mode: StoreMode };

const CLOCK_KEY = "demo_clock";
const DEMO_SWIGGY_KEY = "demo_swiggy";

/**
 * Run a unit of work against the current state. Firebase mode: load → mutate → write
 * changed docs → bump the live doc so screens refetch. Memory mode: serialised in-process.
 */
export async function withState<T>(fn: (ctx: Ctx) => Promise<T>, opts: { runTick?: boolean } = {}): Promise<T> {
  if (storeMode() === "memory") return withMemory(fn, opts);

  const fs = adminDb();
  let loaded: { db: DB; snap: Snapshot; demo: DemoSwiggyAdapter | null; demoSnap: string };
  try {
    loaded = await loadFirestore(fs);
  } catch (e) {
    if (!isQuotaError(e)) throw e;
    fsg.__fsDownUntil = Date.now() + QUOTA_BACKOFF_MS;
    fsg.__fsCache = undefined;
    console.warn("Firestore quota used up; serving from memory for 10 minutes");
    return withMemory(fn, opts);
  }
  const { db, snap, demo, demoSnap } = loaded;
  const claims = firestoreClaims(fs);
  const ctx: Ctx = { db, claims, mode: "firebase" };

  try {
    let changed = 0;
    if (opts.runTick) {
      await tick(db, getAdapter(), now(), claims);
      changed += await persistDB(fs, db, snap);
    }
    const result = await fn(ctx);
    changed += await persistDB(fs, db, snap);
    if (demo && JSON.stringify(demo.exportState()) !== demoSnap) await writeAppState(fs, DEMO_SWIGGY_KEY, demo.exportState());
    if (changed) {
      const version = await pingLive(fs);
      fsg.__fsCache = version ? { version, at: Date.now(), db: structuredClone(db), snap: new Map(snap) } : undefined;
    }
    return result;
  } catch (e) {
    if (isQuotaError(e)) {
      fsg.__fsDownUntil = Date.now() + QUOTA_BACKOFF_MS;
      fsg.__fsCache = undefined;
    }
    throw e;
  }
}

function withMemory<T>(fn: (ctx: Ctx) => Promise<T>, opts: { runTick?: boolean }): Promise<T> {
  return withLock(async () => {
    const ctx: Ctx = { db: getDB(), claims: memoryClaims, mode: "memory" };
    if (opts.runTick) await tick(ctx.db, getAdapter(), now(), ctx.claims);
    return fn(ctx);
  });
}

/** Clock, demo Swiggy order book and data rows: three small reads, plus a full load only when something changed. */
async function loadFirestore(fs: ReturnType<typeof adminDb>) {
  const [clock, demoState, version] = await Promise.all([
    readAppState<{ override: string | null; setAt?: number }>(fs, CLOCK_KEY),
    readAppState<DemoPersisted>(fs, DEMO_SWIGGY_KEY),
    readVersion(fs),
  ]);
  setClockOverride(clock?.override ? new Date(clock.override) : null, clock?.setAt ?? Date.now());

  // The demo Swiggy server's order book must survive across serverless instances.
  const demo = demoAdapterOrNull();
  demo?.importState(demoState);
  const demoSnap = JSON.stringify(demo?.exportState() ?? null);

  const c = fsg.__fsCache;
  if (c && version && c.version === version && Date.now() - c.at < CACHE_MAX_AGE_MS) {
    return { db: structuredClone(c.db), snap: new Map(c.snap), demo, demoSnap };
  }

  let { db, snap } = await loadDB(fs);
  if (db.hostels.length === 0) {
    // Fresh Firebase project: seed today's demo data on the first request.
    await reseed(fs, buildSeed(new Date()));
    ({ db, snap } = await loadDB(fs));
  }
  await loadLog(fs, db);
  // No version stamp yet (fresh project): create one so later requests can reuse this load.
  const v = version || (await pingLive(fs));
  if (v) fsg.__fsCache = { version: v, at: Date.now(), db: structuredClone(db), snap: new Map(snap) };
  return { db, snap, demo, demoSnap };
}

function demoAdapterOrNull(): DemoSwiggyAdapter | null {
  const a = getAdapter();
  return a instanceof DemoSwiggyAdapter ? a : null;
}

export async function setDemoClock(d: Date | null) {
  setClockOverride(d);
  if (storeMode() === "firebase") await writeAppState(adminDb(), CLOCK_KEY, clockSnapshot());
}

/**
 * Reseed today's demo. If real time is already past 3:30 pm IST, the demo clock starts at
 * 3:30 pm so the 4 pm cutoff story can still be shown.
 */
export async function resetDemo() {
  const real = new Date();
  const start = istAt(istDate(real), "15:30");
  setClockOverride(real > start ? start : null);
  const seed = buildSeed(real);
  new DemoSwiggyAdapter().reset();
  if (storeMode() === "memory") {
    resetDB(real);
    return;
  }
  const fs = adminDb();
  await writeAppState(fs, CLOCK_KEY, clockSnapshot());
  fsg.__fsCache = undefined;
  await reseed(fs, seed);
  await writeAppState(fs, DEMO_SWIGGY_KEY, new DemoSwiggyAdapter().exportState());
  await pingLive(fs);
}

export function demoClock() {
  return getClockOverride();
}

/* ------------------------------------------------------------------ viewer */

export const DEMO_ROLE_COOKIE = "ct_demo_role";
export const SESSION_COOKIE = "__session";

/** Judging mode only: never in live mode, where a role cookie could confirm real orders. */
export const demoSwitcherEnabled = () => process.env.DEMO_ROLE_SWITCHER !== "off" && process.env.SWIGGY_MODE !== "live";

const DEMO_PROFILE: Record<Role, string> = {
  student: DEMO_IDS.student,
  committee: DEMO_IDS.committee,
  organiser: DEMO_IDS.organiser,
  ops: DEMO_IDS.ops,
};

export type Viewer = { profileId: string; role: Role; name: string; hostelId: string | null; via: "auth" | "demo" };

/**
 * Who is asking: a Firebase Auth user (email link → session cookie) if signed in, else
 * the demo role picked on the landing page. New Auth users get a student profile; only
 * an admin raises roles.
 */
export async function getViewer(db: DB): Promise<Viewer | null> {
  const jar = await cookies();
  const session = jar.get(SESSION_COOKIE)?.value;
  if (session && storeMode() === "firebase") {
    try {
      const claims = await verifySessionCookie(session);
      let p = db.profiles.find((x) => x.auth_uid === claims.uid);
      if (!p) {
        p = {
          id: newId("usr"),
          name: claims.name ?? claims.email?.split("@")[0] ?? "Student",
          role: "student",
          hostel_id: DEMO_IDS.hostel,
          roll_no: null,
          auth_uid: claims.uid,
          email: claims.email ?? null,
        } satisfies Profile;
        db.profiles.push(p); // persisted by withState
      }
      return { profileId: p.id, role: p.role, name: p.name, hostelId: p.hostel_id, via: "auth" };
    } catch (e) {
      unstable_rethrow(e);
      /* expired or revoked session: fall through to demo */
    }
  }
  if (!demoSwitcherEnabled()) return null;
  const role = jar.get(DEMO_ROLE_COOKIE)?.value as Role | undefined;
  if (!role || !(role in DEMO_PROFILE)) return null;
  const p = db.profiles.find((x) => x.id === DEMO_PROFILE[role]);
  return p ? { profileId: p.id, role, name: p.name, hostelId: p.hostel_id, via: "demo" } : null;
}

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export function requireRole(v: Viewer | null, ...roles: Role[]): Viewer {
  if (!v) throw new HttpError(401, "Pick a role on the home page or sign in");
  if (!roles.includes(v.role)) throw new HttpError(403, `This screen is for ${roles.join(" / ")}`);
  return v;
}
