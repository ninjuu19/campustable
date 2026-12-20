import "server-only";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { classifySwiggyError, SwiggyError } from "./errors";
import { StoredSwiggyAuth, SWIGGY_FOOD_URL } from "./oauth";

/**
 * One MCP session to mcp.swiggy.com/food over Streamable HTTP, authenticated with the
 * batch owner's stored tokens (refreshed automatically on 401). Results are read from
 * `structuredContent` ({ success, data, message }); `content` is only a human summary.
 */
export class SwiggyMcp {
  private client: Client | null = null;
  private connecting: Promise<Client> | null = null;

  private async connect(): Promise<Client> {
    if (this.client) return this.client;
    this.connecting ??= (async () => {
      const authProvider = await StoredSwiggyAuth.load();
      if (!authProvider.tokens()) throw new SwiggyError("Swiggy isn't connected. Ops → Connect Swiggy first.", "auth");
      const transport = new StreamableHTTPClientTransport(new URL(SWIGGY_FOOD_URL), { authProvider });
      const client = new Client({ name: "swiggy-campus-table", version: "1.0.0" });
      try {
        await client.connect(transport);
      } catch (e) {
        if (authProvider.authorizationUrl) throw new SwiggyError("Swiggy login expired. Ops → Connect Swiggy again.", "auth", 401);
        throw classifySwiggyError(e, statusOf(e));
      }
      this.client = client;
      return client;
    })();
    try {
      return await this.connecting;
    } finally {
      this.connecting = null;
    }
  }

  async call<T = unknown>(name: string, args: Record<string, unknown> = {}, timeoutMs = 20_000): Promise<T> {
    const client = await this.connect();
    let res: Awaited<ReturnType<Client["callTool"]>>;
    try {
      res = await client.callTool({ name, arguments: args }, undefined, { timeout: timeoutMs });
    } catch (e) {
      throw classifySwiggyError(e, statusOf(e));
    }
    const sc = (res.structuredContent ?? parseText(res.content)) as { success?: boolean; data?: unknown; message?: string; error?: { message?: string } } | undefined;
    if (res.isError || sc?.success === false) {
      const msg = sc?.error?.message ?? sc?.message ?? textOf(res.content) ?? `${name} failed`;
      throw classifySwiggyError(new Error(msg));
    }
    return (sc && "data" in sc ? sc.data : sc) as T;
  }

  async listTools(): Promise<string[]> {
    const client = await this.connect();
    const r = await client.listTools();
    return r.tools.map((t) => t.name);
  }

  async close() {
    try {
      await this.client?.close();
    } catch {
      /* ignore */
    }
    this.client = null;
  }
}

function statusOf(e: unknown): number | undefined {
  const c = (e as { code?: unknown })?.code;
  return typeof c === "number" && c >= 100 && c < 600 ? c : undefined;
}
function textOf(content: unknown): string | undefined {
  if (!Array.isArray(content)) return undefined;
  const t = content.find((c) => (c as { type?: string }).type === "text") as { text?: string } | undefined;
  return t?.text;
}
function parseText(content: unknown) {
  const t = textOf(content);
  if (!t) return undefined;
  try {
    return JSON.parse(t);
  } catch {
    return undefined;
  }
}
