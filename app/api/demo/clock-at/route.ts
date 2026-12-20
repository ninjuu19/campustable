import { z } from "zod";
import { handle } from "@/lib/api/handler";
import { getViewer, HttpError, requireRole, setDemoClock, withState } from "@/lib/state";
import { swiggyMode } from "@/lib/swiggy/adapter";

const Body = z.object({ at: z.iso.datetime({ offset: true }).nullable() });

/** Demo only: jump the clock to an exact moment (e.g. an event's dinner time). */
export const POST = handle(async (req: Request) => {
  if (swiggyMode() === "live") throw new HttpError(403, "The demo clock is disabled in live mode");
  const { at } = Body.parse(await req.json());
  await withState(async ({ db }) => {
    requireRole(await getViewer(db), "organiser", "ops");
  });
  await setDemoClock(at ? new Date(at) : null);
  await withState(async () => undefined, { runTick: true });
  return { ok: true };
});
