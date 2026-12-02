// Anthropic (Claude) adapter. Used only through server/ai/gateway.ts.
import Anthropic from "@anthropic-ai/sdk";
import { modelFor } from "../models";
import { ModelRefusalError, type ProviderAdapter } from "../types";

let client: Anthropic | null = null;
const getClient = () => (client ??= new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY }));

export const anthropicProvider: ProviderAdapter = {
  name: "anthropic",
  isConfigured: () => !!process.env.ANTHROPIC_API_KEY,
  async complete({ system, messages, maxTokens, json, signal }) {
    const model = modelFor("anthropic");
    const response = await getClient().beta.messages.create(
      {
        model,
        max_tokens: maxTokens,
        system: json ? `${system}\n\nRespond with a single valid JSON object and nothing else.` : system,
        messages,
        // Low effort keeps replies quick; these are short, conversational tasks.
        output_config: { effort: "low" },
        // If the model declines on policy grounds, the API retries on its default fallback model.
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
      },
      { signal },
    );
    if (response.stop_reason === "refusal") throw new ModelRefusalError("anthropic");
    const text = response.content
      .map((block) => (block.type === "text" ? block.text : ""))
      .join("")
      .trim();
    return { text, model: response.model || model };
  },
};
