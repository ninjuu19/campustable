/* eslint-disable @typescript-eslint/no-this-alias */
/**
 * Minimal in-memory stand-in for the firebase-admin Firestore API surface that
 * lib/store/firestore.ts uses: collection().get/doc/orderBy/limit, doc().get/set/update,
 * batch(), runTransaction(), recursiveDelete(). Values are deep-copied like the real SDK.
 */
type Data = Record<string, unknown>;
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));
let autoId = 0;

export class FakeFirestore {
  store = new Map<string, Map<string, Data>>();
  writes = 0;
  transactions = 0;

  private col(name: string) {
    if (!this.store.has(name)) this.store.set(name, new Map());
    return this.store.get(name)!;
  }

  collection(name: string) {
    const fs = this;
    const query = (order?: { field: string; dir: "asc" | "desc" }, lim?: number) => ({
      async get() {
        let docs = [...fs.col(name).entries()].map(([id, d]) => ({ id, data: () => clone(d), get: (f: string) => d[f], exists: true }));
        if (order) docs.sort((a, b) => String(a.data()[order.field]).localeCompare(String(b.data()[order.field])) * (order.dir === "desc" ? -1 : 1));
        if (lim !== undefined) docs = docs.slice(0, lim);
        return { docs, size: docs.length };
      },
      orderBy(field: string, dir: "asc" | "desc" = "asc") {
        return { ...query({ field, dir }, lim), limit: (n: number) => query({ field, dir }, n) };
      },
      limit: (n: number) => query(order, n),
    });
    return {
      ...query(),
      doc: (id?: string) => fs.doc(name, id ?? `auto_${++autoId}`),
    };
  }

  doc(col: string, id: string) {
    const fs = this;
    return {
      col,
      id,
      async get() {
        const d = fs.col(col).get(id);
        return { exists: !!d, id, data: () => (d ? clone(d) : undefined), get: (f: string) => d?.[f] };
      },
      async set(v: Data, opts?: { mergeFields?: string[] }) {
        fs.writes++;
        if (opts?.mergeFields) {
          const cur = fs.col(col).get(id) ?? {};
          const patch = Object.fromEntries(opts.mergeFields.map((k) => [k, clone(v[k])]));
          fs.col(col).set(id, { ...cur, ...patch });
        } else fs.col(col).set(id, clone(v));
      },
      async update(v: Data) {
        const cur = fs.col(col).get(id);
        if (!cur) throw new Error(`NOT_FOUND ${col}/${id}`);
        fs.writes++;
        fs.col(col).set(id, { ...cur, ...clone(v) });
      },
    };
  }

  batch() {
    const ops: (() => Promise<void>)[] = [];
    return {
      set: (ref: ReturnType<FakeFirestore["doc"]>, v: Data, opts?: { mergeFields?: string[] }) => void ops.push(() => ref.set(v, opts)),
      commit: async () => {
        if (ops.length > 500) throw new Error("batch over 500 writes");
        for (const op of ops) await op();
      },
    };
  }

  /** Serialised like Firestore's optimistic transactions under contention. */
  private chain: Promise<unknown> = Promise.resolve();
  runTransaction<T>(fn: (tx: { get: (r: ReturnType<FakeFirestore["doc"]>) => ReturnType<ReturnType<FakeFirestore["doc"]>["get"]>; update: (r: ReturnType<FakeFirestore["doc"]>, v: Data) => void }) => Promise<T>): Promise<T> {
    this.transactions++;
    const run = async () => {
      const pending: (() => Promise<void>)[] = [];
      const out = await fn({ get: (r) => r.get(), update: (r, v) => void pending.push(() => r.update(v)) });
      for (const p of pending) await p();
      return out;
    };
    const next = this.chain.then(run, run);
    this.chain = next.catch(() => undefined);
    return next;
  }

  async recursiveDelete(ref: { doc: unknown } & object) {
    for (const [name] of this.store) if ((ref as unknown as { __name?: string }).__name === name) this.store.delete(name);
  }
}

/** Patch so recursiveDelete knows which collection it was handed. */
export function fakeFirestore() {
  const fs = new FakeFirestore();
  const orig = fs.collection.bind(fs);
  fs.collection = ((name: string) => Object.assign(orig(name), { __name: name })) as typeof fs.collection;
  return fs;
}
