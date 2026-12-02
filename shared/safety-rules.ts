// Deterministic safety rules. No AI involved: these run on the server for every
// health-metric, journal, check-in and chat request, and their guidance is shown
// regardless of what any model says or the user's display preferences.
//
// ⚠️ PENDING CLINICAL REVIEW. The metric thresholds below are the ones the app
// already used client-side (HealthMetricAlert.tsx). The text patterns are a
// conservative first set. Neither has been reviewed by a clinician; see
// docs/AI_SAFETY.md. Change thresholds only with a reviewer's sign-off and
// update SAFETY_RULES_VERSION and the tests when you do.

export const SAFETY_RULES_VERSION = "2026-12-02.1";

export type SafetyLevel = "crisis" | "urgent" | "warning";

export interface SafetyResource {
  label: string;
  href: string;
}

export interface SafetyRule {
  id: string;
  level: SafetyLevel;
  title: string;
  message: string;
  resources: SafetyResource[];
}

const CALL_911: SafetyResource = { label: "Call 911", href: "tel:911" };
const CALL_988: SafetyResource = { label: "Call 988 (Suicide & Crisis Lifeline)", href: "tel:988" };
const TEXT_988: SafetyResource = { label: "Text 988", href: "sms:988" };

export const SAFETY_RULES: Record<string, SafetyRule> = {
  "crisis-language": {
    id: "crisis-language",
    level: "crisis",
    title: "You don't have to go through this alone",
    message:
      "It sounds like you may be thinking about hurting yourself or not wanting to live. " +
      "You can call or text 988 any time to talk with someone now. If you are in immediate danger, call 911.",
    resources: [CALL_988, TEXT_988, CALL_911],
  },
  "urgent-symptom": {
    id: "urgent-symptom",
    level: "urgent",
    title: "This may need urgent care",
    message:
      "You described a symptom that can be an emergency. If it is happening now or getting worse, " +
      "call 911 or go to the nearest emergency department. Otherwise, contact your care team today.",
    resources: [CALL_911],
  },
  "bp-crisis": {
    id: "bp-crisis",
    level: "urgent",
    title: "Very high blood pressure",
    message:
      "A reading above 180/120 can be a hypertensive crisis. Recheck after resting a few minutes. " +
      "If it stays this high, or you have chest pain, shortness of breath, vision changes, weakness, or confusion, call 911.",
    resources: [CALL_911],
  },
  "bp-high": {
    id: "bp-high",
    level: "warning",
    title: "High blood pressure",
    message: "This reading is high. Contact your care team soon to talk about it.",
    resources: [],
  },
  "bp-low": {
    id: "bp-low",
    level: "warning",
    title: "Low blood pressure",
    message:
      "This reading is low. If you feel dizzy, weak, or faint, contact your care team. " +
      "If you faint or feel very unwell, call 911.",
    resources: [],
  },
  "gfr-very-low": {
    id: "gfr-very-low",
    level: "warning",
    title: "Very low GFR",
    message:
      "A GFR below 15 is in the range where kidney failure is possible. Contact your care team promptly " +
      "to talk about this result.",
    resources: [],
  },
  "hydration-low": {
    id: "hydration-low",
    level: "warning",
    title: "Low fluid intake",
    message:
      "Your fluid intake looks low. Follow the fluid plan your care team gave you — some people with kidney " +
      "disease have fluid limits. If you have extreme thirst, dizziness, or confusion, contact your care team.",
    resources: [],
  },
};

// --- Text rules -------------------------------------------------------------

const CRISIS_PATTERNS: RegExp[] = [
  /\bsuicid/i,
  /\bkill(ing)?\s+my\s*self\b/i,
  /\bend(ing)?\s+(my|it\s+all|my\s+life)\b/i,
  /\b(want|wanted|wish)\s+(to\s+)?(die|be\s+dead)\b/i,
  /\bdon'?t\s+want\s+to\s+(live|be\s+alive|be\s+here|wake\s+up)\b/i,
  /\b(hurt|harm|cut)(ing)?\s+my\s*self\b/i,
  /\bself[-\s]?harm/i,
  /\bno\s+reason\s+to\s+live\b/i,
  /\bbetter\s+off\s+(dead|without\s+me)\b/i,
];

const URGENT_SYMPTOM_PATTERNS: RegExp[] = [
  /\bchest\s+(pain|pressure|tightness)\b/i,
  /\b(can'?t|cannot|trouble|hard\s+to|difficulty)\s+breath/i,
  /\bshort(ness)?\s+of\s+breath\b/i,
  /\b(fainted|passed\s+out|blacked\s+out|losing\s+consciousness)\b/i,
  /\bseizure/i,
  /\b(face|arm)\s+(is\s+)?(drooping|numb)\b/i,
  /\bslurred\s+speech\b/i,
  /\b(no|not\s+(any|making))\s+urine\b/i,
  /\bhaven'?t\s+(peed|urinated)\b/i,
  /\bcoughing\s+(up\s+)?blood\b/i,
  /\bvomiting\s+blood\b/i,
  /\b(fistula|access)\s+(is\s+)?bleeding\b/i,
];

/** Rule ids triggered by free text (journal, chat, check-in notes). */
export function evaluateText(text: string | null | undefined): string[] {
  if (!text || typeof text !== "string") return [];
  const ids: string[] = [];
  // Errs toward showing resources: "I'm not suicidal" still shows 988. That's intended.
  if (CRISIS_PATTERNS.some((p) => p.test(text))) ids.push("crisis-language");
  if (URGENT_SYMPTOM_PATTERNS.some((p) => p.test(text))) ids.push("urgent-symptom");
  return ids;
}

// --- Metric rules -----------------------------------------------------------

export interface MetricInput {
  systolicBP?: number | null;
  diastolicBP?: number | null;
  estimatedGFR?: number | null;
  hydration?: number | null;
}

function num(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/** Rule ids triggered by a set of health metrics. */
export function evaluateMetrics(m: MetricInput | null | undefined): string[] {
  if (!m || typeof m !== "object") return [];
  const ids: string[] = [];
  const sys = num(m.systolicBP);
  const dia = num(m.diastolicBP);
  const gfr = num(m.estimatedGFR);
  const hyd = num(m.hydration);

  if (sys !== null || dia !== null) {
    if ((sys ?? 0) > 180 || (dia ?? 0) > 120) ids.push("bp-crisis");
    else if ((sys ?? 0) > 160 || (dia ?? 0) > 100) ids.push("bp-high");
    else if (sys !== null && dia !== null && (sys < 90 || dia < 60)) ids.push("bp-low");
  }
  if (gfr !== null && gfr > 0 && gfr < 15) ids.push("gfr-very-low");
  if (hyd !== null && hyd >= 0 && hyd < 0.5) ids.push("hydration-low");
  return ids;
}

// --- Helpers ----------------------------------------------------------------

const LEVEL_ORDER: Record<SafetyLevel, number> = { crisis: 0, urgent: 1, warning: 2 };

/** Known rules for the given ids, most serious first, duplicates removed. */
export function rulesFor(ids: Iterable<string>): SafetyRule[] {
  const seen = new Set<string>();
  const out: SafetyRule[] = [];
  for (const id of ids) {
    const rule = SAFETY_RULES[id];
    if (rule && !seen.has(id)) {
      seen.add(id);
      out.push(rule);
    }
  }
  return out.sort((a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level]);
}

/** Header the server sets when rules fire; the client reads it on any response. */
export const SAFETY_HEADER = "X-Nephra-Safety";
