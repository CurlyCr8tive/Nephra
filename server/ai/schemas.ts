// zod schemas for every structured AI response. Model output is never trusted
// as-is: the gateway rejects anything that doesn't match, and these schemas
// coerce small formatting differences (numbers as strings, tags as one string).
import { z } from "zod";

const score = z.coerce
  .number()
  .catch(1)
  .transform((n) => Math.min(10, Math.max(1, Math.round(n))));

const stringList = z
  .union([z.array(z.coerce.string()), z.string()])
  .transform((v) => (Array.isArray(v) ? v : v.split(",")).map((s) => s.trim()).filter(Boolean));

const text = z.string().trim().min(1);

/** Journal analysis (journal-service, nlp-service). */
export const JournalAnalysisSchema = z.object({
  stressScore: score,
  fatigueScore: score,
  painScore: score,
  sentiment: z.string().trim().toLowerCase().catch("neutral"),
  tags: stringList.catch([]),
  supportiveResponse: text,
  healthInsights: z.string().optional().catch(undefined),
});
export type JournalAnalysis = z.infer<typeof JournalAnalysisSchema>;

/** Short supportive reply + sentiment for POST /api/journal-entries. */
export const JournalReplySchema = z.object({
  response: text,
  sentiment: z.string().trim().toLowerCase().catch("neutral"),
  tags: stringList.catch([]),
});

/** Enhanced journal analysis (enhanced-journal-service). */
export const EnhancedJournalSchema = z.object({
  stress: score,
  fatigue: score,
  response: text,
  link: z.string().optional().catch(undefined),
});

/** Document and metric checks (openai-service). */
export const ValidationResultSchema = z.object({
  isValid: z.coerce.boolean(),
  confidence: z.coerce.number().min(0).max(1).catch(0),
  analysis: text,
  concerns: stringList.catch([]),
  recommendations: stringList.catch([]),
});

/** Emotional pattern analysis of a journal entry (openai-service). */
export const JournalEmotionSchema = z.object({
  sentiment: z.string().trim().toLowerCase().catch("neutral"),
  emotions: stringList.catch([]),
  analysis: text,
  suggestions: stringList.catch([]),
});
