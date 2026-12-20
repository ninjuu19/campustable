import { now } from "@/lib/time";
import { buildSeed } from "./seed";
import type { DB } from "./types";

/**
 * DEMO store: an in-process copy of the data model, seeded on first use, so the prototype
 * runs with zero setup. With Firebase configured, the same rows live in Firestore
 * (one collection per table); see lib/store/firestore.ts.
 *
 * Note: a serverless deployment can run several instances, each with its own memory.
 * For a shared, persistent demo on Vercel, configure Firebase.
 */
const g = globalThis as unknown as { __campusDB?: DB; __campusLock?: Promise<unknown> };

export function getDB(): DB {
  return (g.__campusDB ??= buildSeed());
}

export function resetDB(at?: Date): DB {
  g.__campusDB = buildSeed(at);
  return g.__campusDB;
}

export function log(db: DB, kind: string, message: string, at = now()) {
  db.log.unshift({ at: at.toISOString(), kind, message });
  db.log.length = Math.min(db.log.length, 200);
}

/**
 * Serialise every state-changing job (cutoff, placement, polling) so two requests can
 * never place the same sub-order twice. Firebase mode uses transactions instead.
 */
export function withLock<T>(fn: () => Promise<T>): Promise<T> {
  const prev = g.__campusLock ?? Promise.resolve();
  const next = prev.then(fn, fn);
  g.__campusLock = next.catch(() => undefined);
  return next;
}

let idSeq = 0;
export function newId(prefix: string): string {
  idSeq += 1;
  return `${prefix}_${Date.now().toString(36)}${idSeq.toString(36)}`;
}
