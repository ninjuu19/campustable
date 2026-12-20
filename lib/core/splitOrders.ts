import { ORDER_CAP, SPLIT_BUFFER } from "@/lib/swiggy/types";

export type Line = {
  /** our row id (topup_order id or plan line id) */
  key: string;
  menuItemId: string;
  name: string;
  price: number;
  qty: number;
};

export type Bin = { lines: Line[]; subtotal: number };

const lineTotal = (l: Line) => l.price * l.qty;

/**
 * Explode a line whose own value exceeds the target into smaller quantity chunks so
 * that every chunk fits in one sub-order.
 */
function explode(lines: Line[], target: number): Line[] {
  const out: Line[] = [];
  for (const l of lines) {
    if (l.price > target) {
      throw new Error(`Item "${l.name}" (₹${l.price}) alone exceeds the ₹${target} per-order budget`);
    }
    if (lineTotal(l) <= target) {
      out.push(l);
      continue;
    }
    const perChunk = Math.floor(target / l.price);
    let left = l.qty;
    let i = 0;
    while (left > 0) {
      const q = Math.min(perChunk, left);
      out.push({ ...l, key: `${l.key}#${i++}`, qty: q });
      left -= q;
    }
  }
  return out;
}

/**
 * First-fit-decreasing bin packing: the fewest sub-orders whose item subtotal stays
 * under `cap - buffer`. The buffer leaves room for taxes and fees; callers must still
 * verify each bin's real `to_pay` with `get_food_cart` (see `verifyAndResplit`).
 */
export function splitOrders(lines: Line[], cap = ORDER_CAP, buffer = SPLIT_BUFFER): Bin[] {
  const target = cap - buffer;
  const items = explode(lines, target).sort((a, b) => lineTotal(b) - lineTotal(a));
  const bins: Bin[] = [];
  for (const it of items) {
    const v = lineTotal(it);
    const bin = bins.find((b) => b.subtotal + v <= target);
    if (bin) {
      bin.lines.push(it);
      bin.subtotal += v;
    } else {
      bins.push({ lines: [it], subtotal: v });
    }
  }
  return bins;
}

/**
 * Verify each bin against the real cart total and re-split any bin whose `to_pay`
 * is over the cap, moving its cheapest line into a fresh pass until all fit.
 */
export async function verifyAndResplit(
  bins: Bin[],
  quote: (bin: Bin) => Promise<number>,
  cap = ORDER_CAP,
  maxRounds = 10,
): Promise<{ bins: Bin[]; toPay: number[] }> {
  let work = bins.map((b) => ({ lines: [...b.lines], subtotal: b.subtotal }));
  for (let round = 0; round < maxRounds; round++) {
    const toPay = [] as number[];
    const overflow: Line[] = [];
    for (const b of work) {
      let tp = await quote(b);
      while (tp > cap && b.lines.length > 1) {
        b.lines.sort((x, y) => lineTotal(y) - lineTotal(x));
        const moved = b.lines.pop()!;
        b.subtotal -= lineTotal(moved);
        overflow.push(moved);
        tp = await quote(b);
      }
      if (tp > cap) throw new Error(`A single line still exceeds ₹${cap} after taxes`);
      toPay.push(tp);
    }
    if (overflow.length === 0) return { bins: work, toPay };
    // Pack the overflow into new bins and verify again.
    work = [...work, ...splitOrders(overflow, cap)];
  }
  throw new Error("Could not fit the batch under the order cap");
}

/** Aggregate lines into Swiggy cart items (one entry per menu item). */
export function toCartItems(lines: Line[]): { menu_item_id: string; quantity: number }[] {
  const m = new Map<string, number>();
  for (const l of lines) m.set(l.menuItemId, (m.get(l.menuItemId) ?? 0) + l.qty);
  return [...m].map(([menu_item_id, quantity]) => ({ menu_item_id, quantity }));
}

/**
 * Minimum-order rule: if a sub-order falls under the kitchen's minimum, first rebalance
 * by moving lines from the fullest bin (keeping it valid); if that is impossible, merge
 * it into a bin with room; failing that, top it up with the cheapest item (`filler`).
 */
export function ensureMinOrder(
  bins: Bin[],
  minOrder: number,
  filler?: Omit<Line, "key" | "qty">,
  cap = ORDER_CAP,
  buffer = SPLIT_BUFFER,
): { bins: Bin[]; fillers: Line[] } {
  const target = cap - buffer;
  const work = bins.map((b) => ({ lines: [...b.lines], subtotal: b.subtotal }));
  const fillers: Line[] = [];
  for (const small of work) {
    if (small.subtotal >= minOrder) continue;
    // 1) merge into another bin with room
    const host = work.find((b) => b !== small && b.lines.length && b.subtotal + small.subtotal <= target);
    if (host) {
      host.lines.push(...small.lines);
      host.subtotal += small.subtotal;
      small.lines = [];
      small.subtotal = 0;
      continue;
    }
    // 2) rebalance from the fullest bin while it stays above the minimum
    const donors = work.filter((b) => b !== small).sort((a, b) => b.subtotal - a.subtotal);
    for (const d of donors) {
      d.lines.sort((x, y) => lineTotal(x) - lineTotal(y));
      for (let i = 0; i < d.lines.length && small.subtotal < minOrder; ) {
        const l = d.lines[i];
        const v = lineTotal(l);
        if (d.subtotal - v >= minOrder && small.subtotal + v <= target) {
          d.lines.splice(i, 1);
          d.subtotal -= v;
          small.lines.push(l);
          small.subtotal += v;
        } else i++;
      }
      if (small.subtotal >= minOrder) break;
    }
    // 3) top up with the cheapest item
    if (small.subtotal < minOrder && small.lines.length && filler) {
      const qty = Math.ceil((minOrder - small.subtotal) / filler.price);
      const l: Line = { ...filler, key: `filler:${fillers.length}`, qty };
      small.lines.push(l);
      small.subtotal += lineTotal(l);
      fillers.push(l);
    }
  }
  return { bins: work.filter((b) => b.lines.length), fillers };
}
