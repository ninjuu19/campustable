import "server-only";
import { GoogleGenAI } from "@google/genai";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";

/**
 * Gemini behind one function so the model is swappable. Structured output only: the
 * response must match a JSON schema and is then Zod-validated — never free-text parsing.
 * Key: gemini-key.txt in the project folder (gitignored), else the GEMINI_API_KEY env var.
 */
function apiKey(): string | null {
  // The project's own gemini-key.txt wins over a machine-wide GEMINI_API_KEY (often set by other tools).
  const file = join(process.cwd(), "gemini-key.txt");
  try {
    const fromFile = existsSync(file) ? readFileSync(file, "utf8").trim() : "";
    if (fromFile) return fromFile;
  } catch {
    /* ignore */
  }
  return process.env.GEMINI_API_KEY?.trim() || null;
}

export function aiAvailable(): boolean {
  return Boolean(apiKey());
}

let resolvedModel: string | null = null;

/**
 * Model to use: GEMINI_MODEL if set; otherwise the newest Flash model this key can call
 * (looked up once with models.list), so a retired model name never breaks the planner.
 */
async function modelName(c: GoogleGenAI): Promise<string> {
  if (process.env.GEMINI_MODEL) return process.env.GEMINI_MODEL;
  if (resolvedModel) return resolvedModel;
  const names: string[] = [];
  try {
    for await (const m of await c.models.list({ config: { pageSize: 100 } })) {
      const actions = (m as { supportedActions?: string[] }).supportedActions ?? [];
      if (m.name && actions.includes("generateContent")) names.push(m.name.replace(/^models\//, ""));
    }
  } catch {
    /* fall through to the default */
  }
  const flash = names
    .filter((n) => /flash/.test(n) && !/(lite|image|tts|audio|live|thinking|exp|preview|embedding)/.test(n))
    .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
  resolvedModel = flash[0] ?? names.find((n) => /flash/.test(n)) ?? "gemini-2.5-flash";
  return resolvedModel;
}

export const GEMINI_MODEL = () => process.env.GEMINI_MODEL || resolvedModel || "auto";

let client: GoogleGenAI | null = null;
let lastError: { at: string; message: string } | null = null;

/** Last Gemini failure (no secrets), shown to organisers so they know the planner fell back. */
export function lastAiError() {
  return lastError;
}

function fail(message: string) {
  // never echo anything that looks like a key
  lastError = { at: new Date().toISOString(), message: message.replace(/AIza[0-9A-Za-z_-]{20,}/g, "[key]").slice(0, 240) };
  console.warn("[gemini]", lastError.message);
  return { error: lastError.message };
}

/** Ask Gemini for JSON matching `schema`. Returns null on any failure (callers fall back). */
export async function generateStructured<T>(args: {
  system: string;
  prompt: string;
  schema: z.ZodType<T>;
  timeoutMs?: number;
}): Promise<{ data: T } | { error: string }> {
  const key = apiKey();
  if (!key) return { error: "no GEMINI_API_KEY" };
  client ??= new GoogleGenAI({ apiKey: key });
  const jsonSchema = z.toJSONSchema(args.schema, { target: "draft-2020-12" }) as Record<string, unknown>;
  delete jsonSchema.$schema;
  try {
    const res = await Promise.race([
      client.models.generateContent({
        model: await modelName(client),
        contents: args.prompt,
        config: {
          systemInstruction: args.system,
          responseMimeType: "application/json",
          responseJsonSchema: jsonSchema,
          temperature: 0.3,
        },
      }),
      new Promise<never>((_, rej) => setTimeout(() => rej(new Error("Gemini timed out")), args.timeoutMs ?? 25_000)),
    ]);
    const parsed = args.schema.safeParse(JSON.parse(res.text ?? ""));
    if (!parsed.success) return fail(`schema mismatch: ${parsed.error.issues[0]?.path.join(".")} ${parsed.error.issues[0]?.message}`);
    lastError = null;
    return { data: parsed.data };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (/not found|404/i.test(msg)) resolvedModel = null; // look the model up again next time
    return fail(msg);
  }
}
