// AI gateway: provider fallback, zod validation, shared prompt, and logging
// without content. Providers are fakes; nothing calls a real AI service.
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { z } from "zod";
import {
  AiUnavailableError,
  generateJson,
  generateText,
  normalizeMessages,
  PROMPT_VERSION,
  setProvidersForTesting,
} from "./gateway";
import { DEFAULT_MODELS, modelFor, type ProviderName } from "./models";
import { NEPHRA_SYSTEM_PROMPT } from "./system-prompt";
import { JournalAnalysisSchema } from "./schemas";
import type { ProviderAdapter, ProviderRequest } from "./types";

type Behavior = string | Error | "hang";

function fake(name: ProviderName, behavior: Behavior, seen: ProviderRequest[] = []): ProviderAdapter {
  return {
    name,
    isConfigured: () => true,
    async complete(req) {
      seen.push(req);
      if (behavior instanceof Error) throw behavior;
      if (behavior === "hang") {
        await new Promise((_, reject) =>
          req.signal.addEventListener("abort", () =>
            reject(Object.assign(new Error("aborted"), { name: "AbortError" })),
          ),
        );
      }
      return { text: behavior as string, model: `${name}-test-model` };
    },
  };
}

let logs: string[] = [];
beforeEach(() => {
  logs = [];
  vi.spyOn(console, "info").mockImplementation((m: unknown) => void logs.push(String(m)));
  delete process.env.AI_PROVIDER_ORDER;
});
afterEach(() => {
  setProvidersForTesting(null);
  vi.restoreAllMocks();
});

describe("generateText", () => {
  it("falls back to the next provider when one fails", async () => {
    setProvidersForTesting({
      openai: fake("openai", Object.assign(new Error("boom"), { status: 500 })),
      anthropic: fake("anthropic", "Hello from the fallback"),
    });
    const r = await generateText({ task: "support-chat", prompt: "synthetic question" });
    expect(r.provider).toBe("anthropic");
    expect(r.text).toBe("Hello from the fallback");
    expect(r.promptVersion).toBe(PROMPT_VERSION);
  });

  it("skips providers that aren't configured", async () => {
    setProvidersForTesting({
      openai: { ...fake("openai", "should not be used"), isConfigured: () => false },
      anthropic: fake("anthropic", "configured one"),
    });
    expect((await generateText({ task: "general", prompt: "hi" })).provider).toBe("anthropic");
  });

  it("moves on when a provider times out", async () => {
    setProvidersForTesting({ openai: fake("openai", "hang"), anthropic: fake("anthropic", "on time") });
    const r = await generateText({ task: "general", prompt: "hi", timeoutMs: 20 });
    expect(r.provider).toBe("anthropic");
    expect(logs.some((l) => l.includes('"reason":"timeout"'))).toBe(true);
  });

  it("throws AiUnavailableError when every provider fails", async () => {
    setProvidersForTesting({ openai: fake("openai", new Error("x")), anthropic: fake("anthropic", "") });
    await expect(generateText({ task: "general", prompt: "hi" })).rejects.toBeInstanceOf(AiUnavailableError);
  });

  it("uses the shared Nephra prompt plus task instructions for every task", async () => {
    const seen: ProviderRequest[] = [];
    setProvidersForTesting({ openai: fake("openai", "ok", seen), perplexity: fake("perplexity", "ok", seen) });
    for (const task of ["clinical-chat", "support-chat", "journal-follow-up", "general"] as const) {
      await generateText({ task, prompt: "hi" });
    }
    expect(seen).toHaveLength(4);
    for (const req of seen) expect(req.system.startsWith(NEPHRA_SYSTEM_PROMPT)).toBe(true);
    expect(seen[0].system).toContain("Always discuss changes with your nephrologist");
  });

  it("clinical chat tries Perplexity first (for citations)", async () => {
    setProvidersForTesting({ openai: fake("openai", "openai"), perplexity: fake("perplexity", "perplexity") });
    expect((await generateText({ task: "clinical-chat", prompt: "hi" })).provider).toBe("perplexity");
  });

  it("AI_PROVIDER_ORDER overrides the default order", async () => {
    process.env.AI_PROVIDER_ORDER = "gemini, openai";
    setProvidersForTesting({ openai: fake("openai", "openai"), gemini: fake("gemini", "gemini") });
    expect((await generateText({ task: "support-chat", prompt: "hi" })).provider).toBe("gemini");
  });

  it("logs task, provider, model, and prompt version, but never the content", async () => {
    setProvidersForTesting({ openai: fake("openai", "SECRET-REPLY-TEXT") });
    await generateText({ task: "support-chat", prompt: "SECRET-SYNTHETIC-SYMPTOM" });
    const all = logs.join("\n");
    expect(all).toContain('"task":"support-chat"');
    expect(all).toContain('"model":"openai-test-model"');
    expect(all).toContain(PROMPT_VERSION);
    expect(all).not.toContain("SECRET-SYNTHETIC-SYMPTOM");
    expect(all).not.toContain("SECRET-REPLY-TEXT");
  });
});

describe("generateJson", () => {
  const schema = z.object({ answer: z.string(), score: z.number() });

  it("returns validated data, tolerating code fences", async () => {
    setProvidersForTesting({ openai: fake("openai", '```json\n{"answer":"yes","score":3}\n```') });
    const r = await generateJson({ task: "general", prompt: "q", schema });
    expect(r.data).toEqual({ answer: "yes", score: 3 });
  });

  it("treats invalid JSON or a schema mismatch as a failure and tries the next provider", async () => {
    setProvidersForTesting({
      openai: fake("openai", "not json at all"),
      anthropic: fake("anthropic", '{"answer": 5}'),
      gemini: fake("gemini", '{"answer":"from gemini","score":1}'),
    });
    const r = await generateJson({ task: "general", prompt: "q", schema });
    expect(r.provider).toBe("gemini");
    expect(logs.filter((l) => l.includes("InvalidOutput"))).toHaveLength(2);
  });

  it("never returns raw output when nothing validates", async () => {
    setProvidersForTesting({ openai: fake("openai", "{}"), anthropic: fake("anthropic", "{}") });
    await expect(generateJson({ task: "general", prompt: "q", schema })).rejects.toBeInstanceOf(AiUnavailableError);
  });

  it("doesn't send JSON tasks to Perplexity", async () => {
    const seen: ProviderRequest[] = [];
    setProvidersForTesting({ perplexity: fake("perplexity", '{"answer":"x","score":1}', seen) });
    await expect(
      generateJson({ task: "general", prompt: "q", schema, providers: ["perplexity"] }),
    ).rejects.toBeInstanceOf(AiUnavailableError);
    expect(seen).toHaveLength(0);
  });

  it("asks the provider for JSON", async () => {
    const seen: ProviderRequest[] = [];
    setProvidersForTesting({ openai: fake("openai", '{"answer":"x","score":1}', seen) });
    await generateJson({ task: "general", prompt: "q", schema });
    expect(seen[0].json).toBe(true);
  });
});

describe("schemas", () => {
  it("journal analysis clamps scores and accepts tags as one string", () => {
    const r = JournalAnalysisSchema.parse({
      stressScore: "12",
      fatigueScore: 0,
      painScore: 4.6,
      sentiment: "Mixed",
      tags: "fatigue, sleep ,",
      supportiveResponse: "Synthetic reply.",
    });
    expect([r.stressScore, r.fatigueScore, r.painScore]).toEqual([10, 1, 5]);
    expect(r.sentiment).toBe("mixed");
    expect(r.tags).toEqual(["fatigue", "sleep"]);
  });

  it("journal analysis requires a reply", () => {
    expect(JournalAnalysisSchema.safeParse({ stressScore: 3, supportiveResponse: "" }).success).toBe(false);
  });
});

describe("messages and models", () => {
  it("starts with a user turn and merges repeated roles", () => {
    expect(
      normalizeMessages([
        { role: "assistant", content: "greeting" },
        { role: "user", content: "a" },
        { role: "user", content: "b" },
        { role: "assistant", content: "" },
        { role: "assistant", content: "c" },
      ]),
    ).toEqual([
      { role: "user", content: "a\n\nb" },
      { role: "assistant", content: "c" },
    ]);
  });

  it("defaults avoid retired model IDs and can be overridden by env", () => {
    const all = Object.values(DEFAULT_MODELS).join(" ");
    expect(all).not.toMatch(/gemini-1\.5|gemini-2\.|gpt-4o|claude-3|sonnet-4-6/);
    process.env.OPENAI_MODEL = "synthetic-model";
    expect(modelFor("openai")).toBe("synthetic-model");
    delete process.env.OPENAI_MODEL;
    expect(modelFor("anthropic")).toBe("claude-opus-5-5");
  });
});
