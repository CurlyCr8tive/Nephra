// The single entry point for every AI call in Nephra.
//
// - Every call uses the shared, versioned NEPHRA_SYSTEM_PROMPT plus task instructions.
// - Providers are tried in order; a failure, timeout, refusal, or invalid output moves on to the next.
// - JSON responses are validated with zod; invalid output is never returned to callers.
// - Logs record task, provider, model, prompt version, timing, and outcome. Never the content.

import type { z } from "zod";
import type { ProviderName } from "./models";
import { PROVIDERS } from "./providers";
import { buildSystemPrompt, PROMPT_VERSION, type AiTask } from "./system-prompt";
import type { ChatMessage, ProviderAdapter } from "./types";

export { PROMPT_VERSION } from "./system-prompt";
export type { AiTask } from "./system-prompt";
export type { ChatMessage } from "./types";

const DEFAULT_TIMEOUT_MS = 25_000;

// Matches each feature's previous provider order, so moving onto the gateway
// changes which code runs, not which provider answers.
const DEFAULT_ORDER: Partial<Record<AiTask, ProviderName[]>> = {
  "clinical-chat": ["perplexity", "openai", "anthropic", "gemini"],
  "journal-analysis": ["anthropic", "openai", "gemini"],
};
const FALLBACK_ORDER: ProviderName[] = ["openai", "anthropic", "gemini", "perplexity"];
// Perplexity has no JSON mode; it is only used for free-text tasks.
const JSON_CAPABLE: ProviderName[] = ["openai", "anthropic", "gemini"];

export interface AiRequest {
  task: AiTask;
  /** A single user message, or a conversation. */
  prompt?: string;
  messages?: ChatMessage[];
  /** Extra system context for this call (appended after the shared prompt). */
  context?: string;
  maxTokens?: number;
  timeoutMs?: number;
  /** Override the provider order for this call. */
  providers?: ProviderName[];
}

export interface AiResult {
  text: string;
  provider: ProviderName;
  model: string;
  promptVersion: string;
  citations: string[];
}

export class AiUnavailableError extends Error {
  constructor(public task: AiTask, public attempts: { provider: ProviderName; reason: string }[]) {
    super(`No AI provider could complete "${task}"`);
    this.name = "AiUnavailableError";
  }
}

// Test seam: lets tests and the eval harness replace providers without network calls.
let providerOverride: Partial<Record<ProviderName, ProviderAdapter>> | null = null;
export function setProvidersForTesting(map: Partial<Record<ProviderName, ProviderAdapter>> | null) {
  providerOverride = map;
}
function adapterFor(name: ProviderName): ProviderAdapter | undefined {
  return providerOverride ? providerOverride[name] : PROVIDERS[name];
}

function orderFor(req: AiRequest, json: boolean): ProviderName[] {
  const fromEnv = process.env.AI_PROVIDER_ORDER?.split(",")
    .map((s) => s.trim())
    .filter((s): s is ProviderName => s in PROVIDERS);
  let order = req.providers ?? (fromEnv?.length ? fromEnv : DEFAULT_ORDER[req.task] ?? FALLBACK_ORDER);
  if (json) order = order.filter((p) => JSON_CAPABLE.includes(p));
  return Array.from(new Set(order));
}

function reasonOf(error: unknown): string {
  if (error && typeof error === "object") {
    const e = error as { name?: string; status?: number };
    if (e.name === "AbortError" || e.name === "TimeoutError") return "timeout";
    if (e.status) return `${e.name ?? "Error"} ${e.status}`;
    if (e.name) return e.name;
  }
  return "error";
}

/** Start with a user turn and merge back-to-back turns from the same role (some providers require alternation). */
export function normalizeMessages(input: ChatMessage[]): ChatMessage[] {
  const out: ChatMessage[] = [];
  for (const m of input) {
    if (!m.content?.trim()) continue;
    if (!out.length && m.role === "assistant") continue;
    const last = out[out.length - 1];
    if (last && last.role === m.role) last.content += `\n\n${m.content}`;
    else out.push({ role: m.role, content: m.content });
  }
  return out;
}

function log(entry: Record<string, unknown>) {
  console.info(JSON.stringify({ event: "ai_call", promptVersion: PROMPT_VERSION, ...entry }));
}

async function run<T>(
  req: AiRequest,
  json: boolean,
  accept: (text: string) => { ok: true; value: T } | { ok: false; reason: string },
): Promise<AiResult & { value: T }> {
  const messages = normalizeMessages(
    req.messages?.length ? req.messages : [{ role: "user", content: req.prompt ?? "" }],
  );
  if (!messages.length) throw new Error("AI request has no content");

  const system = buildSystemPrompt(req.task, req.context);
  const attempts: { provider: ProviderName; reason: string }[] = [];

  for (const name of orderFor(req, json)) {
    const adapter = adapterFor(name);
    if (!adapter || !adapter.isConfigured()) continue;

    const started = Date.now();
    try {
      const result = await adapter.complete({
        system,
        messages,
        maxTokens: req.maxTokens ?? 1024,
        json,
        signal: AbortSignal.timeout(req.timeoutMs ?? DEFAULT_TIMEOUT_MS),
      });
      if (!result.text) throw Object.assign(new Error("empty"), { name: "EmptyResponse" });
      const checked = accept(result.text);
      if (!checked.ok) throw Object.assign(new Error(checked.reason), { name: "InvalidOutput" });

      log({ task: req.task, provider: name, model: result.model, ok: true, ms: Date.now() - started });
      return {
        text: result.text,
        provider: name,
        model: result.model,
        promptVersion: PROMPT_VERSION,
        citations: result.citations ?? [],
        value: checked.value,
      };
    } catch (error) {
      const reason = reasonOf(error);
      attempts.push({ provider: name, reason });
      log({ task: req.task, provider: name, ok: false, reason, ms: Date.now() - started });
    }
  }

  log({ task: req.task, ok: false, reason: attempts.length ? "all_failed" : "none_configured" });
  throw new AiUnavailableError(req.task, attempts);
}

/** Free-text response. Throws AiUnavailableError if every provider fails. */
export async function generateText(req: AiRequest): Promise<AiResult> {
  const { value: _ignored, ...result } = await run(req, false, () => ({ ok: true, value: null }));
  return result;
}

/** Pull the first JSON object out of a reply (tolerates code fences or stray text). */
export function extractJsonObject(text: string): unknown {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("no JSON object");
  return JSON.parse(text.slice(start, end + 1));
}

/**
 * Structured response validated against a zod schema. A provider whose output
 * doesn't parse or validate is treated as failed and the next one is tried.
 */
export async function generateJson<S extends z.ZodType>(
  req: AiRequest & { schema: S },
): Promise<AiResult & { data: z.infer<S> }> {
  const { value, ...result } = await run(req, true, (text) => {
    let raw: unknown;
    try {
      raw = extractJsonObject(text);
    } catch {
      return { ok: false, reason: "unparseable" };
    }
    const parsed = req.schema.safeParse(raw);
    return parsed.success ? { ok: true, value: parsed.data } : { ok: false, reason: "schema_mismatch" };
  });
  return { ...result, data: value as z.infer<S> };
}
