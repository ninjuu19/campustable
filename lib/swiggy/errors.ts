/**
 * Swiggy MCP has no error-code registry, so we classify by HTTP status + message text.
 */
export type SwiggyErrorKind =
  | "cap_exceeded"
  | "restaurant_closed"
  | "cart_conflict"
  | "min_order"
  | "coupon_invalid"
  | "auth"
  | "rate_limited"
  | "timeout"
  | "upstream"
  | "not_found"
  | "disabled"
  | "unknown";

export class SwiggyError extends Error {
  constructor(
    message: string,
    public kind: SwiggyErrorKind,
    public status?: number,
  ) {
    super(message);
    this.name = "SwiggyError";
  }
  /** Safe to retry blindly (never for place_food_order — check get_food_orders first). */
  get retryable() {
    return this.kind === "timeout" || this.kind === "upstream" || this.kind === "rate_limited";
  }
  /** The request may have been applied upstream even though we saw an error. */
  get ambiguous() {
    return this.kind === "timeout" || this.kind === "upstream";
  }
}

const RULES: [RegExp, SwiggyErrorKind][] = [
  [/(rate.?limit|too many requests)/i, "rate_limited"],
  [/(timed? ?out|timeout|ETIMEDOUT|ECONNRESET|aborted)/i, "timeout"],
  [/(₹ ?1,?000|1000|order (value )?(limit|cap)|exceeds?)/i, "cap_exceeded"],
  [/(closed|not (currently )?accepting|unavailable|offline)/i, "restaurant_closed"],
  [/(another restaurant|different restaurant|flush|items from)/i, "cart_conflict"],
  [/(minimum order|min(imum)? (order|value))/i, "min_order"],
  [/coupon/i, "coupon_invalid"],
  [/(unauthori[sz]ed|token|login|expired session|forbidden)/i, "auth"],
  [/not found/i, "not_found"],
];

export function classifySwiggyError(err: unknown, status?: number): SwiggyError {
  if (err instanceof SwiggyError) return err;
  const message = err instanceof Error ? err.message : String(err);
  if (status === 401 || status === 403) return new SwiggyError(message, "auth", status);
  if (status === 429) return new SwiggyError(message, "rate_limited", status);
  if (status === 408 || status === 504) return new SwiggyError(message, "timeout", status);
  for (const [re, kind] of RULES) if (re.test(message)) return new SwiggyError(message, kind, status);
  if (status && status >= 500) return new SwiggyError(message, "upstream", status);
  if (status === 404) return new SwiggyError(message, "not_found", status);
  return new SwiggyError(message, "unknown", status);
}

/** Exponential backoff for upstream timeouts (max 3 attempts). Never wrap placeOrder. */
export async function withRetry<T>(
  fn: () => Promise<T>,
  { attempts = 3, baseMs = 400, sleep = (ms: number) => new Promise((r) => setTimeout(r, ms)) } = {},
): Promise<T> {
  let last: SwiggyError | undefined;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (e) {
      last = classifySwiggyError(e);
      if (!last.retryable || i === attempts - 1) throw last;
      await sleep(baseMs * 2 ** i);
    }
  }
  throw last!;
}
