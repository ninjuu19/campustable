import "server-only";
import { swiggyMode, type SwiggyAdapter } from "./adapter";
import { DemoSwiggyAdapter } from "./demo";
import { LiveSwiggyAdapter } from "./live";

/**
 * SWIGGY_MODE=demo (default) → deterministic mock; SWIGGY_MODE=live → the real Swiggy
 * Food MCP through the batch owner's OAuth session (Ops → Connect Swiggy). Real orders
 * additionally need SWIGGY_ALLOW_REAL_ORDERS=yes.
 */
export function getAdapter(): SwiggyAdapter {
  return swiggyMode() === "live" ? new LiveSwiggyAdapter() : new DemoSwiggyAdapter();
}
