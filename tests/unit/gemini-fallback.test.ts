import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

// Fake @google/genai whose per-model behaviour each test sets.
const calls: { model: string; thinking?: unknown }[] = [];
const behaviour: Record<string, "ok" | "429" | "503"> = {};
vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    models = {
      list: async () =>
        (async function* () {
          for (const name of ["models/gemini-3.6-flash", "models/gemini-3.5-flash-lite", "models/gemini-3.6-flash-image", "models/text-embedding-005"])
            yield { name, supportedActions: name.includes("embedding") ? ["embedContent"] : ["generateContent"] };
        })(),
      generateContent: async ({ model, config }: { model: string; config: { thinkingConfig?: unknown } }) => {
        calls.push({ model, thinking: config.thinkingConfig });
        const b = behaviour[model] ?? "ok";
        if (b === "429") throw new Error('{"error":{"code":429,"message":"You exceeded your current quota"}}');
        if (b === "503") throw new Error('{"error":{"code":503,"message":"This model is currently experiencing high demand."}}');
        return { text: JSON.stringify({ ok: true, by: model }) };
      },
    };
  },
}));

const schema = z.object({ ok: z.boolean(), by: z.string() });

describe("Gemini model fallback", () => {
  beforeEach(() => {
    vi.resetModules(); // fresh model cache per test
    process.env.GEMINI_API_KEY = "test-key";
    delete process.env.GEMINI_MODEL;
    calls.length = 0;
    for (const k of Object.keys(behaviour)) delete behaviour[k];
  });

  it("moves to Flash-Lite after a 429, then goes straight to it", async () => {
    behaviour["gemini-3.6-flash"] = "429";
    const { generateStructured, GEMINI_MODEL, lastAiError } = await import("@/lib/ai/gemini");
    expect(await generateStructured({ system: "s", prompt: "p", schema })).toEqual({ data: { ok: true, by: "gemini-3.5-flash-lite" } });
    expect(calls.map((c) => c.model)).toEqual(["gemini-3.6-flash", "gemini-3.5-flash-lite"]); // image/embedding models never tried
    expect(GEMINI_MODEL()).toBe("gemini-3.5-flash-lite");
    expect(lastAiError()).toBeNull();

    calls.length = 0;
    await generateStructured({ system: "s", prompt: "p", schema });
    expect(calls.map((c) => c.model)).toEqual(["gemini-3.5-flash-lite"]); // out-of-quota model skipped for a while
  });

  it("treats a 503 'high demand' spike as a reason to try the next model", async () => {
    behaviour["gemini-3.6-flash"] = "503";
    const { generateStructured } = await import("@/lib/ai/gemini");
    expect(await generateStructured({ system: "s", prompt: "p", schema })).toEqual({ data: { ok: true, by: "gemini-3.5-flash-lite" } });
    expect(calls.map((c) => c.model)).toEqual(["gemini-3.6-flash", "gemini-3.5-flash-lite"]);
  });

  it("asks Gemini 3 models for low thinking so plans come back fast", async () => {
    const { generateStructured } = await import("@/lib/ai/gemini");
    await generateStructured({ system: "s", prompt: "p", schema });
    expect(calls[0]).toEqual({ model: "gemini-3.6-flash", thinking: { thinkingLevel: "LOW" } });
  });

  it("reports the last error when every model fails", async () => {
    behaviour["gemini-3.6-flash"] = "429";
    behaviour["gemini-3.5-flash-lite"] = "503";
    const { generateStructured, lastAiError } = await import("@/lib/ai/gemini");
    const res = await generateStructured({ system: "s", prompt: "p", schema });
    expect(res).toMatchObject({ error: expect.stringMatching(/flash-lite.*503/) });
    expect(lastAiError()?.message).toMatch(/503/);
  });
});
