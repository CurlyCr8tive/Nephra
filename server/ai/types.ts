import type { ProviderName } from "./models";

export type ChatMessage = { role: "user" | "assistant"; content: string };

export interface ProviderRequest {
  system: string;
  messages: ChatMessage[];
  maxTokens: number;
  /** Ask the provider for a JSON object (the caller still validates it). */
  json: boolean;
  signal: AbortSignal;
}

export interface ProviderResult {
  text: string;
  model: string;
  citations?: string[];
}

export interface ProviderAdapter {
  name: ProviderName;
  isConfigured(): boolean;
  complete(req: ProviderRequest): Promise<ProviderResult>;
}

/** The model declined to answer (Anthropic stop_reason "refusal"). */
export class ModelRefusalError extends Error {
  constructor(provider: string) {
    super(`${provider} declined the request`);
    this.name = "ModelRefusalError";
  }
}
