import "server-only";
import { getViewer, HttpError, requireRole, withState, type Viewer } from "@/lib/state";

const isLocal = (req: Request) => ["localhost", "127.0.0.1", "[::1]"].includes(new URL(req.url).hostname);

/**
 * Who may connect, test or disconnect the batch owner's Swiggy account: an ops user who
 * signed in with Firebase Auth. On the public demo anyone can pick "Ops" from the role
 * switcher, so a demo-cookie ops user is only accepted on localhost.
 */
export async function requireSwiggyAdmin(req: Request): Promise<Viewer> {
  const v = await withState(async ({ db }) => requireRole(await getViewer(db), "ops"));
  if (v.via !== "auth" && !isLocal(req)) throw new HttpError(403, "Sign in with your email as an ops user to manage the Swiggy connection.");
  return v;
}

export async function canManageSwiggy(req: Request): Promise<boolean> {
  try {
    await requireSwiggyAdmin(req);
    return true;
  } catch {
    return false;
  }
}
