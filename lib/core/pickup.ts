/** Unique 4-digit pickup code per student per slot. */
export function generatePickupCode(
  used: Set<string>,
  rng: () => number = Math.random,
  preferred?: string,
): string {
  if (preferred && /^\d{4}$/.test(preferred) && !used.has(preferred)) {
    used.add(preferred);
    return preferred;
  }
  if (used.size >= 9000) throw new Error("No pickup codes left for this slot");
  for (;;) {
    const code = String(1000 + Math.floor(rng() * 9000));
    if (!used.has(code)) {
      used.add(code);
      return code;
    }
  }
}

/**
 * Assign rack shelves by kitchen batch: each kitchen gets its own shelf (stable order by
 * restaurant id). With more kitchens than shelves, shelves are shared round-robin.
 */
export function assignShelves(restaurantIds: string[], shelves: number): Map<string, number> {
  if (shelves < 1) throw new Error("Rack needs at least one shelf");
  const sorted = [...new Set(restaurantIds)].sort();
  return new Map(sorted.map((id, i) => [id, (i % shelves) + 1]));
}

/** Small deterministic RNG for seeds and tests. */
export function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
