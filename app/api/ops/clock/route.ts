import { z } from "zod";
import { handle } from "@/lib/api/handler";
import { getViewer, HttpError, requireRole, setDemoClock, withState } from "@/lib/state";
import { swiggyMode } from "@/lib/swiggy/adapter";
import { istAt, istDate } from "@/lib/time";

const Body = z.object({ time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable() });

/** Ops-only demo clock: jump to 3:59 / 4:00 / 7:30 / 7:50 pm, or back to real time. */
export const POST = handle(async (req: Request) => {
  if (swiggyMode() === "live") throw new HttpError(403, "The demo clock is disabled in live mode");
  const { time } = Body.parse(await req.json());
  await withState(async ({ db }) => {
    requireRole(await getViewer(db), "ops");
  });
  const at = time ? istAt(istDate(new Date()), time) : null;
  await setDemoClock(at);
  // run a scheduler pass at the new time so the effect is visible immediately
  await withState(async () => undefined, { runTick: true });
  return { ok: true, demoClock: at?.toISOString() ?? null };
});
