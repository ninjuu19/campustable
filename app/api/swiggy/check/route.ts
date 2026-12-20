import { z } from "zod";
import { handle } from "@/lib/api/handler";
import { requireSwiggyAdmin } from "@/lib/swiggy/guard";
import { LiveSwiggyAdapter } from "@/lib/swiggy/live";

const Body = z.object({ query: z.string().max(60).optional() });

/**
 * Read-only live check against the real Swiggy Food MCP: tools/list, get_addresses
 * (labels only), search_restaurants near the default address. Places nothing and works
 * even while the app runs on demo data.
 */
export const POST = handle(async (req: Request) => {
  await requireSwiggyAdmin(req);
  const { query } = Body.parse(await req.json().catch(() => ({})));
  const live = new LiveSwiggyAdapter();
  try {
    return await live.liveCheck(query ?? "");
  } finally {
    await live.close();
  }
});
