import { handle } from "@/lib/api/handler";
import { eventView, ownEvent } from "@/lib/events";
import { getViewer, requireRole, storeMode, withState } from "@/lib/state";
import { swiggyMode } from "@/lib/swiggy/adapter";
import { getClockOverride } from "@/lib/time";

export const GET = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  return withState(
    async ({ db }) => {
      const viewer = await getViewer(db);
      const meta = { swiggyMode: swiggyMode(), store: storeMode(), demoClock: getClockOverride()?.toISOString() ?? null, viewer };
      const v = requireRole(viewer, "organiser");
      return { meta, data: eventView(db, ownEvent(db, id, v.profileId)) };
    },
    { runTick: true },
  );
});
