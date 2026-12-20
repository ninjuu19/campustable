import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { accessTokens, seen, startFakeSwiggy } from "../support/fake-swiggy";

let stop: () => Promise<void>;
let base = "";

beforeAll(async () => {
  ({ base, stop } = await startFakeSwiggy());
  process.env.SWIGGY_MCP_URL = `${base}/food`;
  process.env.OAUTH_REDIRECT_URL = "http://localhost:3000/api/swiggy/callback";
});
afterAll(() => stop());

describe("Swiggy OAuth 2.1 + PKCE + MCP (local stand-in)", () => {
  it("registers, logs in, stores encrypted tokens and runs a read-only live check", async () => {
    const { startSwiggyLogin, finishSwiggyLogin, swiggyConnection } = await import("@/lib/swiggy/oauth");
    const { LiveSwiggyAdapter } = await import("@/lib/swiggy/live");

    expect((await swiggyConnection()).connected).toBe(false);

    // 1. Connect → DCR + PKCE → Swiggy login URL
    const { url, state } = await startSwiggyLogin("http://localhost:3000", "Ops Demo");
    const login = new URL(url);
    expect(login.origin + login.pathname).toBe(`${base}/auth/authorize`);
    expect(login.searchParams.get("code_challenge_method")).toBe("S256");
    expect(login.searchParams.get("redirect_uri")).toBe("http://localhost:3000/api/swiggy/callback");
    expect(seen).toContain("POST /auth/register");

    // 2. The user approves on Swiggy → redirect back with code + state
    const r = await fetch(url, { redirect: "manual" });
    const back = new URL(r.headers.get("location")!);
    expect(back.searchParams.get("state")).toBe(state);

    // a forged/mismatched state is refused
    await expect(finishSwiggyLogin(back.searchParams.get("code")!, state, "someone-else")).rejects.toThrow(/state/);

    // 3. Callback swaps the code (with the PKCE verifier) for tokens
    await finishSwiggyLogin(back.searchParams.get("code")!, state, state);
    const conn = await swiggyConnection();
    expect(conn).toMatchObject({ connected: true, canRefresh: true, connectedBy: "Ops Demo" });

    // 4. Real MCP calls with the Bearer token: tools/list, get_addresses, search_restaurants
    const live = new LiveSwiggyAdapter();
    const check = await live.liveCheck();
    await live.close();
    expect(check.tools).toEqual(expect.arrayContaining(["get_addresses", "search_restaurants"]));
    expect(check.addresses).toEqual([
      { label: "Hostel B", isDefault: true },
      { label: "HOME", isDefault: false },
    ]);
    expect(JSON.stringify(check)).not.toContain("Home street"); // no street addresses leave the server
    expect(check.restaurants.map((x) => x.name)).toEqual(["Real Biryani"]); // OPEN only

    // 5. Access token expires upstream → 401 → SDK refreshes with the stored refresh token
    accessTokens.clear();
    const before = seen.filter((x) => x === "POST /auth/token").length;
    const again = new LiveSwiggyAdapter();
    const addresses = await again.getAddresses();
    await again.close();
    expect(addresses).toHaveLength(2);
    expect(seen.filter((x) => x === "POST /auth/token").length).toBe(before + 1);
  });
});
