import { handle } from "@/lib/api/handler";
import { getViewer, HttpError, requireRole, resetDemo, withState } from "@/lib/state";
import { swiggyMode } from "@/lib/swiggy/adapter";

/** Ops-only: reseed demo data for today and clear the demo clock. */
export const POST = handle(async () => {
  if (swiggyMode() === "live") throw new HttpError(403, "Reset is disabled in live mode");
  await withState(async ({ db }) => {
    requireRole(await getViewer(db), "ops");
  });
  await resetDemo();
  return { ok: true };
});
