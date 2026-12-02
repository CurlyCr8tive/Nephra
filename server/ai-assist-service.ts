// Document checks, metric checks, support chat, and journal emotion analysis.
// Every call goes through the AI gateway (shared prompt, provider fallback,
// zod-validated output). Formerly openai-service.ts.
import { generateJson, generateText } from "./ai/gateway";
import { JournalEmotionSchema, ValidationResultSchema } from "./ai/schemas";

export interface ValidationResult {
  isValid: boolean;
  confidence: number;
  analysis: string;
  concerns: string[];
  recommendations: string[];
}

const VALIDATION_JSON =
  "Return JSON with: isValid (boolean), confidence (0-1), analysis (string), concerns (string[]), recommendations (string[]).";

function patientLines(info: { age?: number; gender?: string; stage?: number; conditions?: string[] }): string {
  return [
    `Kidney disease stage: ${info.stage ?? "unknown"}`,
    info.conditions?.length ? `Known conditions: ${info.conditions.join(", ")}` : "",
    info.age ? `Age: ${info.age}` : "",
    info.gender ? `Gender: ${info.gender}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

/** Checks a kidney-related document for format, consistency, and things to ask about. */
export async function validateMedicalDocument(
  documentType: string,
  patientInfo: { age?: number; gender?: string; stage?: number; conditions?: string[] },
  documentData: string,
): Promise<ValidationResult> {
  try {
    const { data } = await generateJson({
      task: "document-check",
      schema: ValidationResultSchema,
      prompt: documentData,
      context: `Document type: ${documentType}\n${patientLines(patientInfo)}\n\n${VALIDATION_JSON}`,
    });
    return data;
  } catch (error) {
    console.error("Document check failed:", (error as Error)?.name);
    return {
      isValid: false,
      confidence: 0,
      analysis: "An error occurred during document validation. Please try again later.",
      concerns: ["Unable to validate document due to a technical error."],
      recommendations: ["Please have a healthcare professional review this document."],
    };
  }
}

/** Checks a set of self-tracked readings for likely typos or values to raise with the care team. */
export async function validateHealthMetrics(
  patientInfo: { age?: number; gender?: string; stage?: number },
  healthData: {
    date: Date;
    hydration: number;
    systolicBP: number;
    diastolicBP: number;
    painLevel: number;
    stressLevel: number;
    estimatedGFR: number;
  },
): Promise<ValidationResult> {
  try {
    const { data } = await generateJson({
      task: "metrics-check",
      schema: ValidationResultSchema,
      prompt: [
        `Date: ${healthData.date}`,
        `Hydration level (1-10): ${healthData.hydration}`,
        `Blood pressure: ${healthData.systolicBP}/${healthData.diastolicBP}`,
        `Pain level (1-10): ${healthData.painLevel}`,
        `Stress level (1-10): ${healthData.stressLevel}`,
        `Estimated GFR: ${healthData.estimatedGFR}`,
      ].join("\n"),
      context: `${patientLines(patientInfo)}\n\n${VALIDATION_JSON}`,
    });
    return data;
  } catch (error) {
    console.error("Metrics check failed:", (error as Error)?.name);
    return {
      isValid: false,
      confidence: 0,
      analysis: "An error occurred during health metrics validation. Please try again later.",
      concerns: ["Unable to validate metrics due to a technical error."],
      recommendations: ["Continue monitoring your health and consult with your healthcare provider as scheduled."],
    };
  }
}

/** Supportive chat for kidney patients. Returns a fallback message if every provider fails. */
export async function getNephraSupportChat(userMessage: string): Promise<string> {
  try {
    const { text } = await generateText({ task: "support-chat", prompt: userMessage });
    return text;
  } catch (error) {
    console.error("Support chat failed:", (error as Error)?.name);
    return "I'm sorry, I'm having trouble processing your request right now. Please try again later or contact your healthcare provider if you have urgent questions.";
  }
}

/** Emotional patterns in a journal entry. */
export async function analyzeJournalEntry(journalText: string): Promise<{
  sentiment: string;
  emotions: string[];
  analysis: string;
  suggestions: string[];
}> {
  try {
    const { data } = await generateJson({
      task: "journal-analysis",
      schema: JournalEmotionSchema,
      prompt: journalText,
      context:
        "Instead of scores, return JSON with: sentiment (positive|negative|neutral|mixed), emotions (string[]), analysis (string), suggestions (string[]).",
    });
    return data;
  } catch (error) {
    console.error("Journal emotion analysis failed:", (error as Error)?.name);
    return {
      sentiment: "unknown",
      emotions: [],
      analysis: "An error occurred during journal analysis. Please try again later.",
      suggestions: ["Continue journaling as it can be beneficial for emotional processing."],
    };
  }
}
