import type { ProviderName } from "../models";
import type { ProviderAdapter } from "../types";
import { anthropicProvider } from "./anthropic";
import { openaiProvider } from "./openai";
import { geminiProvider } from "./gemini";
import { perplexityProvider } from "./perplexity";

export const PROVIDERS: Record<ProviderName, ProviderAdapter> = {
  anthropic: anthropicProvider,
  openai: openaiProvider,
  gemini: geminiProvider,
  perplexity: perplexityProvider,
};
