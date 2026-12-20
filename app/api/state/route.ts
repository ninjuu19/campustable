import { z } from "zod";
import { handle } from "@/lib/api/handler";
import { getViewer, requireRole, storeMode, withState } from "@/lib/state";
import { swiggyMode } from "@/lib/swiggy/adapter";
import { getClockOverride } from "@/lib/time";
import { committeeView, opsView, studentView } from "@/lib/views";

const View = z.enum(["student", "committee", "ops", "me"]);

/** Live state for one screen. Also runs a scheduler pass (cutoff, placement, polling). */
export const GET = handle(async (req: Request) => {
  const view = View.parse(new URL(req.url).searchParams.get("view") ?? "me");
  return withState(
    async ({ db }) => {
      const viewer = await getViewer(db);
      const meta = { swiggyMode: swiggyMode(), store: storeMode(), demoClock: getClockOverride()?.toISOString() ?? null, viewer };
      if (view === "me") return { meta };
      if (view === "student") {
        const v = requireRole(viewer, "student");
        return { meta, data: studentView(db, v.profileId, v.hostelId) };
      }
      if (view === "committee") {
        const v = requireRole(viewer, "committee");
        return { meta, data: committeeView(db, v.hostelId!) };
      }
      const v = requireRole(viewer, "ops");
      return { meta, data: opsView(db, v.hostelId!) };
    },
    { runTick: true },
  );
});
