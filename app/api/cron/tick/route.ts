import { handle } from "@/lib/api/handler";
import { HttpError, withState } from "@/lib/state";

/** Vercel Cron (every minute): cutoff, scheduled placement, tracking poll. */
export const GET = handle(async (req: Request) => {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) throw new HttpError(401, "Unauthorized");
  await withState(async () => undefined, { runTick: true });
  return { ok: true };
});
