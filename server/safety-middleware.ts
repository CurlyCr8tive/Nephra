import type { Request, Response, NextFunction } from "express";
import {
  evaluateMetrics,
  evaluateText,
  rulesFor,
  SAFETY_HEADER,
  SAFETY_RULES_VERSION,
} from "@shared/safety-rules";

// Fields that carry the user's own new words. Conversation history fields are
// deliberately excluded so an old message doesn't re-trigger on every request.
const TEXT_FIELDS = [
  "content",
  "userMessage",
  "message",
  "notes",
  "note",
  "text",
  "entry",
  "journalEntry",
  "prompt",
  "followUpPrompt",
  "question",
] as const;

const METRIC_CONTAINERS = ["metrics", "healthData"] as const;

/** Rule ids triggered by a request body. Exported for tests. */
export function evaluateRequestBody(body: unknown): string[] {
  if (!body || typeof body !== "object" || Array.isArray(body)) return [];
  const b = body as Record<string, unknown>;
  const ids = new Set<string>();

  for (const f of TEXT_FIELDS) {
    for (const id of evaluateText(typeof b[f] === "string" ? (b[f] as string) : null)) ids.add(id);
  }
  for (const id of evaluateMetrics(b as any)) ids.add(id);
  for (const c of METRIC_CONTAINERS) {
    if (b[c] && typeof b[c] === "object") for (const id of evaluateMetrics(b[c] as any)) ids.add(id);
  }
  return Array.from(ids);
}

/**
 * Runs deterministic safety rules on every write to /api. When a rule fires:
 * - sets the X-Nephra-Safety header (rule ids), which the client turns into guidance;
 * - adds `safetyFlags` to JSON object responses, including error responses, so the
 *   guidance still reaches the user when an AI provider fails.
 * Logs rule ids and the route only, never the user's text.
 */
export function safetyCheck(req: Request, res: Response, next: NextFunction) {
  if (req.method !== "POST" && req.method !== "PUT" && req.method !== "PATCH") return next();

  const ids = evaluateRequestBody(req.body);
  if (ids.length === 0) return next();

  const rules = rulesFor(ids);
  res.setHeader(SAFETY_HEADER, rules.map((r) => r.id).join(","));
  console.log(`🛟 Safety rules fired on ${req.method} ${req.path}: ${rules.map((r) => r.id).join(", ")}`);

  const originalJson = res.json.bind(res);
  res.json = (payload: any) => {
    if (payload && typeof payload === "object" && !Array.isArray(payload)) {
      payload = { ...payload, safetyFlags: rules, safetyRulesVersion: SAFETY_RULES_VERSION };
    }
    return originalJson(payload);
  };
  next();
}
