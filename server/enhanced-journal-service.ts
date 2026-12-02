/**
 * Enhanced Journal Service: journal analysis and follow-up conversation.
 * Every AI call goes through the AI gateway (shared prompt, provider fallback,
 * zod-validated output). Logs never include entry text or replies.
 */
import { JournalEntry, InsertJournalEntry, journalEntries } from "@shared/schema";
import { db } from "./db";
import { generateJson, generateText, type ChatMessage } from "./ai/gateway";
import { EnhancedJournalSchema } from "./ai/schemas";

interface AIJournalAnalysis {
  stress: number;
  fatigue: number;
  response: string;
  link?: string;
}

const VERIFIED_LINKS = [
  "https://www.kidney.org",
  "https://www.niddk.nih.gov/health-information/kidney-disease",
  "https://www.kidneyfund.org",
  "https://unos.org/transplant",
];

const ANALYSIS_CONTEXT = `Consider kidney-specific concerns: fluid retention and swelling, fatigue from anemia or dialysis, sodium/potassium/phosphorus limits, medication side effects, dialysis or transplant concerns, blood pressure, and the emotional weight of chronic illness.
Estimate stress and fatigue from 1-10 and write a supportive, kidney-focused reply under 300 words that fits a phone screen.
If you include a link, use only one of: ${VERIFIED_LINKS.join(", ")}.
Return JSON: { "stress": number, "fatigue": number, "response": "string", "link": "string (optional)" }`;

const FALLBACK_REPLY =
  "I'm having trouble analyzing your entry right now, but I appreciate you sharing. How else can I support you today?";

/** Analyze a journal entry. Never throws; returns a gentle fallback if every provider fails. */
export async function analyzeJournalEntryEnhanced(entry: string): Promise<AIJournalAnalysis> {
  try {
    const { data } = await generateJson({
      task: "journal-analysis",
      schema: EnhancedJournalSchema,
      prompt: entry,
      context: ANALYSIS_CONTEXT,
      maxTokens: 1000,
    });
    // Drop any link the model invented.
    const link = data.link && VERIFIED_LINKS.some((u) => data.link!.startsWith(u)) ? data.link : "";
    return { stress: data.stress, fatigue: data.fatigue, response: data.response, link };
  } catch (error) {
    console.error("Enhanced journal analysis unavailable:", (error as Error)?.name);
    return { stress: 5, fatigue: 5, response: FALLBACK_REPLY, link: "" };
  }
}

/**
 * Process and save a journal entry with enhanced AI analysis
 */
export async function processEnhancedJournalEntry(
  userId: number,
  content: string
): Promise<{ entry: JournalEntry, aiAnalysis: AIJournalAnalysis }> {
  const aiAnalysis = await analyzeJournalEntryEnhanced(content);

  // Pain isn't estimated by this pipeline yet.
  const painScore = 5;

  const journalData: InsertJournalEntry = {
    content: content,
    date: new Date(),
    userId: userId,
    aiResponse: aiAnalysis.response,
    sentiment: aiAnalysis.response.substring(0, 50),
    stressScore: aiAnalysis.stress,
    fatigueScore: aiAnalysis.fatigue,
    painScore: painScore,
    tags: aiAnalysis.response.toLowerCase().includes("pain") ? ["pain"] : []
  };

  const [savedEntry] = await db.insert(journalEntries).values(journalData).returning();

  return {
    entry: savedEntry,
    aiAnalysis
  };
}

/**
 * Follow-up response in a journal conversation.
 */
export async function getJournalFollowUpResponse(
  _userId: number,
  followUpPrompt: string,
  previousContext: { role: 'user' | 'ai', content: string }[]
): Promise<string> {
  const messages: ChatMessage[] = [
    ...previousContext
      .filter((m) => m.content?.trim())
      .map((m): ChatMessage => ({ role: m.role === "user" ? "user" : "assistant", content: m.content })),
    { role: "user", content: followUpPrompt },
  ];
  try {
    const { text } = await generateText({ task: "journal-follow-up", messages, maxTokens: 1000 });
    return text;
  } catch (error) {
    console.error("Journal follow-up unavailable:", (error as Error)?.name);
    return "I'm having trouble responding right now. How else can I support you today?";
  }
}
