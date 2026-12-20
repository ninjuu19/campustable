import { handle } from "@/lib/api/handler";
import { requireSwiggyAdmin } from "@/lib/swiggy/guard";
import { disconnectSwiggy } from "@/lib/swiggy/oauth";

export const POST = handle(async (req: Request) => {
  await requireSwiggyAdmin(req);
  await disconnectSwiggy();
  return { ok: true };
});
