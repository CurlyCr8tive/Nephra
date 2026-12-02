/**
 * AI provider status for /api/status. All AI calls go through server/ai/gateway.ts;
 * this module only reports which providers are configured and which model each uses.
 * (It no longer creates its own clients or calls providers directly.)
 */
import { modelFor, type ProviderName } from "./ai/models";
import { PROVIDERS } from "./ai/providers";
import { generateText, PROMPT_VERSION } from "./ai/gateway";

export const getProvidersStatus = (): Record<
  string,
  { available: boolean; model: string; lastError: string | null }
> => {
  const out: Record<string, { available: boolean; model: string; lastError: string | null }> = {};
  for (const name of Object.keys(PROVIDERS) as ProviderName[]) {
    const configured = PROVIDERS[name].isConfigured();
    out[name] = {
      available: configured,
      model: modelFor(name),
      lastError: configured ? null : "API key not configured",
    };
  }
  return out;
};

export const AI_PROMPT_VERSION = PROMPT_VERSION;

/** Kept for compatibility: first available provider, via the gateway. */
export const getResponseFromAvailableProvider = async (
  prompt: string,
  context?: string,
): Promise<{ text: string; provider: string; success: boolean }> => {
  try {
    const result = await generateText({ task: "general", prompt, context });
    return { text: result.text, provider: result.provider, success: true };
  } catch {
    return {
      text: "I'm sorry, I'm having trouble accessing my knowledge systems at the moment. Please try again later.",
      provider: "fallback",
      success: false,
    };
  }
};
