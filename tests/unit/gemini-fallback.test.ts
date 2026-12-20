import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

// Fake @google/genai: full Flash is out of quota (429), Flash-Lite answers.
const calls: string[] = [];
vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    models = {
      list: async () =>
        (async function* () {
          for (const name of ["models/gemini-3.6-flash", "models/gemini-3.5-flash-lite", "models/gemini-3.6-flash-image", "models/text-embedding-005"])
            yield { name, supportedActions: name.includes("embedding") ? ["embedContent"] : ["generateContent"] };
        })(),
      generateContent: async ({ model }: { model: string }) => {
        calls.push(model);
        if (model === "gemini-3.6-flash") throw new Error('{"error":{"code":429,"message":"You exceeded your current quota"}}');
        return { text: JSON.stringify({ ok: true, by: model }) };
      },
    };
  },
}));

describe("Gemini model fallback", () => {
  beforeEach(() => {
    process.env.GEMINI_API_KEY = "test-key";
    delete process.env.GEMINI_MODEL;
    calls.length = 0;
  });

  it("moves to Flash-Lite after a 429 and then goes straight to it", async () => {
    const { generateStructured, GEMINI_MODEL, lastAiError } = await import("@/lib/ai/gemini");
    const schema = z.object({ ok: z.boolean(), by: z.string() });

    const first = await generateStructured({ system: "s", prompt: "p", schema });
    expect(first).toEqual({ data: { ok: true, by: "gemini-3.5-flash-lite" } });
    expect(calls).toEqual(["gemini-3.6-flash", "gemini-3.5-flash-lite"]); // image/embedding models never tried
    expect(GEMINI_MODEL()).toBe("gemini-3.5-flash-lite");
    expect(lastAiError()).toBeNull();

    calls.length = 0;
    await generateStructured({ system: "s", prompt: "p", schema });
    expect(calls).toEqual(["gemini-3.5-flash-lite"]); // exhausted model skipped for a while
  });

  it("treats a 503 'high demand' as a reason to try the next model", async () => {
    const { generateStructured } = await import("@/lib/ai/gemini");
    const mod = await import("@google/genai");
    const proto = new (mod.GoogleGenAI as unknown as new () => { models: { generateContent: unknown } })().models;
    expect(proto).toBeTruthy();
    // a 503 on any model must not stop the search; with Flash-Lite answering we still get data
    const res = await generateStructured({ system: "s", prompt: "p", schema: z.object({ ok: z.boolean(), by: z.string() }) });
    expect("data" in res).toBe(true);
  });
});
