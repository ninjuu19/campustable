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
  // GEMINI_DISABLED=1 forces the rule-based planner (e2e runs need deterministic picks).
  if (process.env.GEMINI_DISABLED === "1") return null;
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

let resolvedModel: string | null = null; // last model that answered
let candidates: string[] | null = null;
const exhausted = new Map<string, number>(); // model → time its quota ran out

/** Quota is per model (and per project), so after a 429 we skip that model for a while. */
const EXHAUSTED_FOR_MS = 15 * 60_000;
/** A 503 "high demand" spike is short-lived: skip that model for 2 minutes only. */
const BUSY_FOR_MS = 2 * 60_000;

/**
 * Keep "thinking" short: these are structured lookups against a given menu, and default
 * (HIGH) thinking on Gemini 3 models can take longer than the page should wait.
 * Gemini 3+: thinkingLevel LOW; Gemini 2.5: thinkingBudget 0; other models: default.
 */
function thinkingFor(model: string): Record<string, unknown> | undefined {
  const v = Number(/gemini-(\d+(?:\.\d+)?)/.exec(model)?.[1] ?? NaN);
  if (v >= 3) return { thinkingLevel: "LOW" };
  if (v >= 2.5) return { thinkingBudget: 0 };
  return undefined;
}
const noThinkingConfig = new Set<string>(); // models that refused the setting

/**
 * Models to try, best first: GEMINI_MODEL if set; otherwise what this key can call
 * (models.list, cached): newest full Flash, then Flash-Lite, then other free text models.
 * A retired or quota-limited model never breaks the planner: we move down the list.
 */
const DEFAULT_MODELS = ["gemini-2.5-flash", "gemini-2.5-flash-lite"];

async function modelCandidates(c: GoogleGenAI): Promise<string[]> {
  if (process.env.GEMINI_MODEL) return process.env.GEMINI_MODEL.split(",").map((m) => m.trim()).filter(Boolean);
  if (candidates) return candidates;
  const names: string[] = [];
  try {
    for await (const m of await c.models.list({ config: { pageSize: 100 } })) {
      const actions = (m as { supportedActions?: string[] }).supportedActions ?? [];
      if (m.name && actions.includes("generateContent")) names.push(m.name.replace(/^models\//, ""));
    }
  } catch {
    /* fall through to defaults */
  }
  const newest = (xs: string[]) => [...xs].sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
  const notText = /(image|tts|audio|live|embedding|vision|robotics|computer-use)/;
  const flash = newest(names.filter((n) => /flash/.test(n) && !/lite/.test(n) && !notText.test(n) && !/(exp|preview|thinking)/.test(n)));
  const lite = newest(names.filter((n) => /flash-lite/.test(n) && !notText.test(n) && !/exp/.test(n)));
  const other = newest(names.filter((n) => /hydrogen|helium/.test(n) && !notText.test(n)));
  const list = [...flash.slice(0, 2), ...lite.slice(0, 2), ...other.slice(0, 1)];
  candidates = list.length ? [...new Set(list)] : DEFAULT_MODELS;
  return candidates;
}

export const GEMINI_MODEL = () => resolvedModel || process.env.GEMINI_MODEL || "auto";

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
  const deadline = Date.now() + (args.timeoutMs ?? 25_000);
  // The first call lists models (then cached). Don't let a slow listing eat the deadline:
  // fall back to the default pair this time and let the listing finish in the background.
  const all = await Promise.race([
    modelCandidates(client),
    new Promise<string[]>((r) => setTimeout(() => r(DEFAULT_MODELS), Math.max(0, deadline - Date.now() - 3_000))),
  ]);
  const now = Date.now();
  const fresh = all.filter((m) => (exhausted.get(m) ?? 0) + EXHAUSTED_FOR_MS < now);
  const order = [...new Set([...(resolvedModel && fresh.includes(resolvedModel) ? [resolvedModel] : []), ...(fresh.length ? fresh : all)])];
  let lastMsg = "no Gemini model available";
  for (const model of order) {
    const left = deadline - Date.now();
    if (left < 2_000) break;
    try {
      const res = await Promise.race([
        client.models.generateContent({
          model,
          contents: args.prompt,
          config: {
            systemInstruction: args.system,
            responseMimeType: "application/json",
            responseJsonSchema: jsonSchema,
            temperature: 0.3,
            ...(thinkingFor(model) && !noThinkingConfig.has(model) ? { thinkingConfig: thinkingFor(model) } : {}),
          },
        }),
        new Promise<never>((_, rej) => setTimeout(() => rej(new Error("Gemini timed out")), left)),
      ]);
      const parsed = args.schema.safeParse(JSON.parse(res.text ?? ""));
      if (!parsed.success) return fail(`schema mismatch (${model}): ${parsed.error.issues[0]?.path.join(".")} ${parsed.error.issues[0]?.message}`);
      resolvedModel = model;
      lastError = null;
      return { data: parsed.data };
    } catch (e) {
      lastMsg = `${model}: ${e instanceof Error ? e.message : String(e)}`;
      if (/429|quota|RESOURCE_EXHAUSTED|rate limit/i.test(lastMsg)) {
        exhausted.set(model, Date.now());
        continue; // quota is per model: try the next one
      }
      if (/503|UNAVAILABLE|overloaded|high demand/i.test(lastMsg)) {
        exhausted.set(model, Date.now() - EXHAUSTED_FOR_MS + BUSY_FOR_MS); // Google-side spike: skip briefly
        continue;
      }
      if (/thinking/i.test(lastMsg) && /400|invalid|unsupported|not supported/i.test(lastMsg) && !noThinkingConfig.has(model)) {
        noThinkingConfig.add(model); // retry this model without the thinking setting next time
        candidates = candidates ? [model, ...candidates.filter((m) => m !== model)] : candidates;
        continue;
      }
      if (/not found|404|not supported/i.test(lastMsg)) {
        candidates = null; // the list changed: look it up again next time
        continue;
      }
      if (/timed out/i.test(lastMsg)) continue; // a lighter model may still answer in the time left
      break; // bad key, etc. won't be fixed by another model
    }
  }
  return fail(lastMsg);
}
