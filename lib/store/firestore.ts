import "server-only";
import type { Firestore, Transaction } from "firebase-admin/firestore";
import type { Claims } from "@/lib/core/claims";
import type { DB, SubOrder } from "./types";

/**
 * Firestore persistence: one collection per table (doc id = row primary key). Load the
 * working set, let the unit-tested core logic mutate it, then write only changed docs.
 * The two steps that must never happen twice run as Firestore transactions.
 */

type TableKey = Exclude<keyof DB, "log">;

const TABLES: [TableKey, string][] = [
  ["hostels", "id"],
  ["profiles", "id"],
  ["mess_menus", "id"],
  ["topup_slots", "id"],
  ["topup_orders", "id"],
  ["events", "id"],
  ["diet_poll_responses", "id"],
  ["meal_plans", "id"],
  ["batches", "id"],
  ["sub_orders", "id"],
  ["saved_preferences", "organiser_id"],
];

export type Snapshot = Map<string, string>;
const key = (table: string, id: string) => `${table}/${id}`;

export async function loadDB(fs: Firestore): Promise<{ db: DB; snap: Snapshot }> {
  const db = { log: [] } as unknown as DB;
  const snap: Snapshot = new Map();
  await Promise.all(
    TABLES.map(async ([table, pk]) => {
      const qs = await fs.collection(table).get();
      const rows = qs.docs.map((d) => d.data() as Record<string, unknown>);
      (db as Record<string, unknown>)[table] = rows;
      for (const r of rows) snap.set(key(table, String(r[pk])), JSON.stringify(r));
    }),
  );
  return { db, snap };
}

export async function persistDB(fs: Firestore, db: DB, snap: Snapshot): Promise<number> {
  let changed = 0;
  let batch = fs.batch();
  let ops = 0;
  const flush = async () => {
    if (ops) await batch.commit();
    batch = fs.batch();
    ops = 0;
  };
  for (const [table, pk] of TABLES) {
    for (const r of db[table] as unknown as Record<string, unknown>[]) {
      const id = String(r[pk]);
      const json = JSON.stringify(r);
      const prevJson = snap.get(key(table, id));
      if (prevJson === json) continue;
      const ref = fs.collection(table).doc(id);
      if (prevJson === undefined) {
        batch.set(ref, r); // new row
      } else {
        // Write only the fields this request changed, so a concurrent request's
        // updates to other fields of the same doc are never overwritten.
        const prev = JSON.parse(prevJson) as Record<string, unknown>;
        const fields = Object.keys(r).filter((k) => JSON.stringify(r[k]) !== JSON.stringify(prev[k]));
        if (!fields.length) continue;
        batch.set(ref, r, { mergeFields: fields });
      }
      snap.set(key(table, id), json);
      changed++;
      if (++ops >= 450) await flush(); // Firestore batch limit is 500 writes
    }
  }
  for (const l of db.log.filter((x) => !(x as { persisted?: boolean }).persisted)) {
    batch.set(fs.collection("activity_log").doc(), { at: l.at, kind: l.kind, message: l.message });
    (l as { persisted?: boolean }).persisted = true;
    if (++ops >= 450) await flush();
  }
  await flush();
  return changed;
}

export async function loadLog(fs: Firestore, db: DB) {
  const qs = await fs.collection("activity_log").orderBy("at", "desc").limit(40).get();
  db.log = qs.docs.map((d) => ({ ...(d.data() as DB["log"][number]), persisted: true }));
}

export function firestoreClaims(fs: Firestore): Claims {
  return {
    async claimSlotClose(slotId) {
      return fs.runTransaction(async (tx: Transaction) => {
        const ref = fs.collection("topup_slots").doc(slotId);
        const doc = await tx.get(ref);
        if (!doc.exists || doc.get("status") !== "open") return false;
        tx.update(ref, { status: "closed" });
        return true;
      });
    },
    async claimSubOrder(sub: SubOrder, startedAt: Date) {
      return fs.runTransaction(async (tx: Transaction) => {
        const ref = fs.collection("sub_orders").doc(sub.id);
        const doc = await tx.get(ref);
        if (!doc.exists) return false;
        const cur = doc.data() as SubOrder;
        const free = !cur.swiggy_order_id && cur.attempts === sub.attempts && (cur.status === "pending" || cur.status === "placing");
        if (!free) return false;
        tx.update(ref, { status: "placing", attempts: cur.attempts + 1, attempt_started_at: startedAt.toISOString() });
        return true;
      });
    },
  };
}

/** Server-only settings (demo clock, demo Swiggy order book) shared across instances. */
export async function readAppState<T>(fs: Firestore, k: string): Promise<T | null> {
  const doc = await fs.collection("app_state").doc(k).get();
  return doc.exists ? ((doc.get("value") as T) ?? null) : null;
}

export async function writeAppState(fs: Firestore, k: string, value: unknown) {
  await fs.collection("app_state").doc(k).set({ value: JSON.parse(JSON.stringify(value)), updated_at: new Date().toISOString() });
}

/** Tell listening screens something changed. Returns the new version stamp (null if the write failed). */
export async function pingLive(fs: Firestore): Promise<string | null> {
  const at = `${new Date().toISOString()}#${Math.random().toString(36).slice(2, 8)}`;
  try {
    await fs.collection("live").doc("ping").set({ at });
    return at;
  } catch {
    return null; /* screens also poll */
  }
}

/** Current data version: the stamp of the last write anywhere. One document read. */
export async function readVersion(fs: Firestore): Promise<string | null> {
  const doc = await fs.collection("live").doc("ping").get();
  return doc.exists ? String((doc.data() as { at?: string }).at ?? "") : null;
}

/** Replace all demo data with a fresh seed (ops "Reset demo" / first run). */
export async function reseed(fs: Firestore, db: DB) {
  for (const [table] of TABLES) if (table !== "profiles" && table !== "hostels") await fs.recursiveDelete(fs.collection(table));
  await fs.recursiveDelete(fs.collection("activity_log"));
  // keep signed-in users' profiles; overwrite demo ones
  await persistDB(fs, { ...db, log: [] }, new Map());
}
