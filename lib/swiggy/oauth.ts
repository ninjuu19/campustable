import "server-only";
import { randomBytes } from "node:crypto";
import { auth, type OAuthClientProvider } from "@modelcontextprotocol/sdk/client/auth.js";
import type { OAuthClientInformationMixed, OAuthClientMetadata, OAuthTokens } from "@modelcontextprotocol/sdk/shared/auth.js";
import { SwiggyError } from "./errors";
import { loadOAuthState, saveOAuthState, type SwiggyOAuthState } from "./token-store";

/**
 * Swiggy MCP auth: OAuth 2.1 + PKCE with Dynamic Client Registration (POST /auth/register),
 * discovered from mcp.swiggy.com/.well-known/*. Tokens last 5 days and refresh; the
 * MCP SDK refreshes them on a 401 through this provider. One connection: the batch
 * owner's Swiggy account, used for every batch order (master prompt §4).
 */
export const SWIGGY_FOOD_URL = process.env.SWIGGY_MCP_URL || "https://mcp.swiggy.com/food";
const PENDING_TTL_MS = 10 * 60_000;

export class StoredSwiggyAuth implements OAuthClientProvider {
  authorizationUrl: URL | null = null;
  constructor(
    private s: SwiggyOAuthState,
    private readonly redirect: string,
  ) {}

  static async load(redirectUrl?: string) {
    const s = await loadOAuthState();
    return new StoredSwiggyAuth(s, redirectUrl ?? s.pending?.redirectUrl ?? defaultRedirect());
  }

  get snapshot(): SwiggyOAuthState {
    return this.s;
  }
  private async persist(patch: Partial<SwiggyOAuthState>) {
    this.s = { ...this.s, ...patch };
    await saveOAuthState(this.s);
  }

  get redirectUrl() {
    return this.redirect;
  }
  get clientMetadata(): OAuthClientMetadata {
    return {
      client_name: "Swiggy Campus Table",
      redirect_uris: [this.redirect],
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
      scope: "mcp:tools",
    };
  }
  async state() {
    const state = randomBytes(16).toString("base64url");
    await this.persist({ pending: { state, codeVerifier: this.s.pending?.codeVerifier ?? "", redirectUrl: this.redirect, createdAt: new Date().toISOString() } });
    return state;
  }
  clientInformation() {
    const c = this.s.client as OAuthClientInformationMixed | undefined;
    // a registration made for another redirect URI can't be reused
    const uris = (c as { redirect_uris?: string[] } | undefined)?.redirect_uris;
    if (c && uris && !uris.includes(this.redirect)) return undefined;
    return c;
  }
  async saveClientInformation(info: OAuthClientInformationMixed) {
    await this.persist({ client: info as unknown as Record<string, unknown> });
  }
  tokens() {
    return this.s.tokens as OAuthTokens | undefined;
  }
  async saveTokens(tokens: OAuthTokens) {
    await this.persist({ tokens: tokens as unknown as Record<string, unknown>, tokensSavedAt: new Date().toISOString(), lastError: undefined });
  }
  redirectToAuthorization(url: URL) {
    this.authorizationUrl = url; // the route handler sends the browser there
  }
  async saveCodeVerifier(codeVerifier: string) {
    await this.persist({ pending: { ...(this.s.pending ?? { state: "", redirectUrl: this.redirect, createdAt: new Date().toISOString() }), codeVerifier } });
  }
  codeVerifier() {
    const v = this.s.pending?.codeVerifier;
    if (!v) throw new SwiggyError("No Swiggy login in progress. Start again from Connect Swiggy.", "auth");
    return v;
  }
  async invalidateCredentials(scope: "all" | "client" | "tokens" | "verifier") {
    if (scope === "all") await this.persist({ client: undefined, tokens: undefined, pending: undefined });
    else if (scope === "client") await this.persist({ client: undefined });
    else if (scope === "tokens") await this.persist({ tokens: undefined });
    else await this.persist({ pending: undefined });
  }
}

export function defaultRedirect(origin?: string) {
  if (process.env.OAUTH_REDIRECT_URL) return process.env.OAUTH_REDIRECT_URL;
  return `${origin ?? "http://localhost:3000"}/api/swiggy/callback`;
}

/** Step 1: register if needed, make PKCE + state, return Swiggy's login URL. */
export async function startSwiggyLogin(origin: string, connectedBy: string): Promise<{ url: string; state: string }> {
  const p = await StoredSwiggyAuth.load(defaultRedirect(origin));
  await p.invalidateCredentials("verifier");
  let result: Awaited<ReturnType<typeof auth>>;
  try {
    result = await auth(p, { serverUrl: SWIGGY_FOOD_URL, scope: "mcp:tools" });
  } catch (e) {
    throw new SwiggyError(`Couldn't start Swiggy login: ${e instanceof Error ? e.message : String(e)}`, "auth");
  }
  if (result === "AUTHORIZED") return { url: "/ops?swiggy=connected", state: "" }; // already have working tokens
  if (!p.authorizationUrl) throw new SwiggyError("Swiggy didn't return a login URL", "auth");
  const state = p.snapshot.pending?.state ?? p.authorizationUrl.searchParams.get("state") ?? "";
  await saveOAuthState({ ...p.snapshot, connectedBy });
  return { url: p.authorizationUrl.toString(), state };
}

/** Step 2: Swiggy redirected back with ?code&state; swap the code for tokens. */
export async function finishSwiggyLogin(code: string, state: string, cookieState: string | undefined) {
  const p = await StoredSwiggyAuth.load();
  const pending = p.snapshot.pending;
  if (!pending || !state || pending.state !== state || cookieState !== state) throw new SwiggyError("Swiggy login state didn't match. Start again.", "auth");
  if (Date.now() - new Date(pending.createdAt).getTime() > PENDING_TTL_MS) throw new SwiggyError("Swiggy login took too long. Start again.", "auth");
  try {
    const r = await auth(p, { serverUrl: SWIGGY_FOOD_URL, authorizationCode: code, scope: "mcp:tools" });
    if (r !== "AUTHORIZED") throw new Error("not authorized");
  } catch (e) {
    await saveOAuthState({ ...p.snapshot, lastError: e instanceof Error ? e.message : String(e) });
    throw new SwiggyError(`Swiggy login failed: ${e instanceof Error ? e.message : String(e)}`, "auth");
  }
  await saveOAuthState({ ...p.snapshot, pending: undefined });
}

export async function swiggyConnection() {
  const s = await loadOAuthState();
  const t = s.tokens as { expires_in?: number; refresh_token?: string } | undefined;
  const expiresAt = t?.expires_in && s.tokensSavedAt ? new Date(new Date(s.tokensSavedAt).getTime() + t.expires_in * 1000).toISOString() : null;
  return {
    connected: Boolean(t),
    canRefresh: Boolean(t?.refresh_token),
    expiresAt,
    connectedBy: s.connectedBy ?? null,
    lastError: s.lastError ?? null,
    endpoint: SWIGGY_FOOD_URL,
  };
}

export async function disconnectSwiggy() {
  const s = await loadOAuthState();
  await saveOAuthState({ client: s.client }); // keep the client registration, drop tokens
}
