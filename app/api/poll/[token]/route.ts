import { z } from "zod";
import { handle } from "@/lib/api/handler";
import { submitPoll } from "@/lib/events";
import { HttpError, withState } from "@/lib/state";

/** Public diet poll: anyone holding the event's poll link can answer. */
export const GET = handle(async (_req: Request, ctx: { params: Promise<{ token: string }> }) => {
  const { token } = await ctx.params;
  return withState(async ({ db }) => {
    const ev = db.events.find((e) => e.poll_token === token);
    if (!ev) throw new HttpError(404, "This poll link is not valid");
    return { name: ev.name, startsAt: ev.starts_at };
  });
});

const Body = z.object({ name: z.string().trim().min(1).max(80), answer: z.string().trim().min(1).max(500) });

export const POST = handle(async (req: Request, ctx: { params: Promise<{ token: string }> }) => {
  const { token } = await ctx.params;
  const body = Body.parse(await req.json());
  return withState(async ({ db }) => submitPoll(db, token, body.name, body.answer));
});
