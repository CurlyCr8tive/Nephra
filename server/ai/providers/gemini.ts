// Google Gemini adapter. Used only through server/ai/gateway.ts.
import { GoogleGenerativeAI } from "@google/generative-ai";
import { modelFor } from "../models";
import type { ProviderAdapter } from "../types";

const apiKey = () => process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || "";

export const geminiProvider: ProviderAdapter = {
  name: "gemini",
  isConfigured: () => !!apiKey(),
  async complete({ system, messages, maxTokens, json, signal }) {
    const model = modelFor("gemini");
    const generative = new GoogleGenerativeAI(apiKey()).getGenerativeModel({
      model,
      systemInstruction: system,
      generationConfig: {
        maxOutputTokens: maxTokens,
        ...(json ? { responseMimeType: "application/json" } : {}),
      },
    });
    const result = await generative.generateContent(
      {
        contents: messages.map((m) => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text: m.content }],
        })),
      },
      { signal },
    );
    return { text: result.response.text().trim(), model };
  },
};
