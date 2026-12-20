import { createHash, randomBytes } from "node:crypto";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";

/**
 * Local stand-in for mcp.swiggy.com mirroring the documented contract: /.well-known
 * discovery, Dynamic Client Registration (/auth/register), /auth/authorize (PKCE S256 +
 * state), /auth/token (code + refresh) and a Streamable HTTP MCP endpoint at /food that
 * requires the Bearer token. Used by unit and e2e tests; never talks to Swiggy.
 */
let base = "";
const codes = new Map<string, { challenge: string; redirect: string; clientId: string }>();
export const accessTokens = new Set<string>();
export const seen: string[] = [];

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((ok) => {
    let b = "";
    req.on("data", (c) => (b += c));
    req.on("end", () => ok(b));
  });
}
function json(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}
const parseForm = (s: string, ct = "") => (ct.includes("json") ? (JSON.parse(s) as Record<string, string>) : Object.fromEntries(new URLSearchParams(s)));

function fakeSwiggy() {
  const mcp = () => {
    const s = new McpServer({ name: "fake-swiggy-food", version: "1.0.0" });
    s.registerTool("get_addresses", { description: "addresses" }, async () => ({
      content: [{ type: "text", text: "2 addresses" }],
      structuredContent: { success: true, data: { addresses: [{ id: "addr_1", addressLine: "Hostel B, JIIT Sector 62", addressCategory: "OTHER", addressTag: "Hostel B" }, { id: "addr_2", addressLine: "Home street 1", addressCategory: "HOME" }], resolution: { defaultAddressId: "addr_1" } } },
    }));
    s.registerTool("search_restaurants", { description: "search", inputSchema: { addressId: z.string(), query: z.string().optional() } }, async ({ addressId }) => ({
      content: [{ type: "text", text: "ok" }],
      structuredContent: { success: true, data: { restaurants: addressId === "addr_1" ? [{ id: "r1", name: "Real Biryani", availabilityStatus: "OPEN" }, { id: "r2", name: "Shut Cafe", availabilityStatus: "CLOSED" }] : [] } },
    }));
    return s;
  };

  return createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", base);
    seen.push(`${req.method} ${url.pathname}`);
    if (url.pathname.startsWith("/.well-known/oauth-protected-resource")) return json(res, 200, { resource: `${base}/food`, authorization_servers: [base] });
    if (url.pathname.startsWith("/.well-known/oauth-authorization-server"))
      return json(res, 200, {
        issuer: base,
        authorization_endpoint: `${base}/auth/authorize`,
        token_endpoint: `${base}/auth/token`,
        registration_endpoint: `${base}/auth/register`,
        response_types_supported: ["code"],
        grant_types_supported: ["authorization_code", "refresh_token"],
        code_challenge_methods_supported: ["S256"],
        token_endpoint_auth_methods_supported: ["none"],
        scopes_supported: ["mcp:tools", "mcp:resources", "mcp:prompts"],
      });
    if (url.pathname === "/auth/register" && req.method === "POST") {
      const meta = JSON.parse(await readBody(req));
      return json(res, 201, { ...meta, client_id: `cli_${randomBytes(4).toString("hex")}`, client_id_issued_at: Math.floor(Date.now() / 1000) });
    }
    if (url.pathname === "/auth/authorize") {
      const p = url.searchParams;
      if (p.get("code_challenge_method") !== "S256" || !p.get("code_challenge") || !p.get("state")) return json(res, 400, { error: "invalid_request" });
      const code = randomBytes(8).toString("hex");
      codes.set(code, { challenge: p.get("code_challenge")!, redirect: p.get("redirect_uri")!, clientId: p.get("client_id")! });
      const back = new URL(p.get("redirect_uri")!);
      back.searchParams.set("code", code);
      back.searchParams.set("state", p.get("state")!);
      res.writeHead(302, { location: back.toString() });
      return res.end();
    }
    if (url.pathname === "/auth/token" && req.method === "POST") {
      const f = parseForm(await readBody(req), req.headers["content-type"]);
      if (f.grant_type === "authorization_code") {
        const c = codes.get(f.code);
        const ok = c && c.redirect === f.redirect_uri && createHash("sha256").update(f.code_verifier).digest("base64url") === c.challenge;
        if (!ok) return json(res, 400, { error: "invalid_grant" });
        codes.delete(f.code);
      } else if (f.grant_type !== "refresh_token") return json(res, 400, { error: "unsupported_grant_type" });
      const at = `at_${randomBytes(6).toString("hex")}`;
      accessTokens.add(at);
      return json(res, 200, { access_token: at, token_type: "Bearer", expires_in: 432000, refresh_token: `rt_${randomBytes(6).toString("hex")}`, scope: "mcp:tools" });
    }
    if (url.pathname === "/food") {
      const token = (req.headers.authorization ?? "").replace(/^Bearer /, "");
      if (!accessTokens.has(token)) {
        res.writeHead(401, { "www-authenticate": `Bearer resource_metadata="${base}/.well-known/oauth-protected-resource"` });
        return res.end();
      }
      const body = req.method === "POST" ? JSON.parse(await readBody(req)) : undefined;
      const t = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
      const s = mcp();
      res.on("close", () => {
        void t.close();
        void s.close();
      });
      await s.connect(t);
      return t.handleRequest(req, res, body);
    }
    json(res, 404, { error: "not found" });
  });
}


export async function startFakeSwiggy(port = 0): Promise<{ base: string; stop: () => Promise<void> }> {
  const server: Server = fakeSwiggy();
  await new Promise<void>((ok) => server.listen(port, "127.0.0.1", ok));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return { base, stop: () => new Promise<void>((ok) => server.close(() => ok())) };
}
