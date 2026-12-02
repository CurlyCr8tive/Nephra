// Model IDs for every AI provider, in one place.
// Each can be overridden with an environment variable without a code change.
// Checked against the providers' deprecation pages on 2026-12-02:
// - gemini-1.5-flash and gemini-2.5-flash are shut down; gemini-3.8-flash is current.
// - gpt-4o snapshots shut down 2027-01-14; gpt-6-luna is the named replacement.

export type ProviderName = "anthropic" | "openai" | "gemini" | "perplexity";

const DEFAULTS: Record<ProviderName, string> = {
  anthropic: "claude-opus-5-5",
  openai: "gpt-6-luna",
  gemini: "gemini-3.8-flash",
  perplexity: "sonar",
};

const ENV_KEYS: Record<ProviderName, string> = {
  anthropic: "ANTHROPIC_MODEL",
  openai: "OPENAI_MODEL",
  gemini: "GEMINI_MODEL",
  perplexity: "PERPLEXITY_MODEL",
};

/** The model a provider should use right now (read at call time so env changes apply). */
export function modelFor(provider: ProviderName): string {
  return process.env[ENV_KEYS[provider]]?.trim() || DEFAULTS[provider];
}

export const DEFAULT_MODELS = DEFAULTS;
