import { handle } from "@/lib/api/handler";
import { swiggyMode } from "@/lib/swiggy/adapter";
import { canManageSwiggy } from "@/lib/swiggy/guard";
import { realOrdersAllowed } from "@/lib/swiggy/live";
import { swiggyConnection } from "@/lib/swiggy/oauth";

/** Connection status for the ops screen (no tokens or addresses ever leave the server). */
export const GET = handle(async (req: Request) => {
  const [conn, canManage] = await Promise.all([swiggyConnection(), canManageSwiggy(req)]);
  return { data: { ...conn, mode: swiggyMode(), realOrders: realOrdersAllowed(), canManage } };
});
