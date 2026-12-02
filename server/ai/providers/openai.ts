// OpenAI adapter. Used only through server/ai/gateway.ts.
import OpenAI from "openai";
import { modelFor } from "../models";
import type { ProviderAdapter } from "../types";

let client: OpenAI | null = null;
const getClient = () => (client ??= new OpenAI({ apiKey: process.env.OPENAI_API_KEY }));

export const openaiProvider: ProviderAdapter = {
  name: "openai",
  isConfigured: () => !!process.env.OPENAI_API_KEY,
  async complete({ system, messages, maxTokens, json, signal }) {
    const model = modelFor("openai");
    const response = await getClient().chat.completions.create(
      {
        model,
        messages: [{ role: "system", content: system }, ...messages],
        max_completion_tokens: maxTokens,
        ...(json ? { response_format: { type: "json_object" as const } } : {}),
      },
      { signal },
    );
    return { text: response.choices[0]?.message?.content?.trim() ?? "", model: response.model || model };
  },
};
