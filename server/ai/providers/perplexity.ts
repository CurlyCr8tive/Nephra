// Perplexity adapter (web search with citations). Used only through server/ai/gateway.ts.
import { modelFor } from "../models";
import type { ProviderAdapter } from "../types";

export const perplexityProvider: ProviderAdapter = {
  name: "perplexity",
  isConfigured: () => !!process.env.PERPLEXITY_API_KEY,
  async complete({ system, messages, maxTokens, signal }) {
    const model = modelFor("perplexity");
    const response = await fetch("https://api.perplexity.ai/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.PERPLEXITY_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages: [{ role: "system", content: system }, ...messages],
        temperature: 0.2,
        max_tokens: maxTokens,
        search_recency_filter: "year",
      }),
      signal,
    });
    if (!response.ok) throw Object.assign(new Error(`Perplexity HTTP ${response.status}`), { status: response.status });
    const data = (await response.json()) as any;
    return {
      text: String(data?.choices?.[0]?.message?.content ?? "").trim(),
      model: data?.model || model,
      citations: Array.isArray(data?.citations) ? data.citations.map(String) : [],
    };
  },
};
