import "server-only";

import { createGoogleGenerativeAI } from "@ai-sdk/google";

export const AI_DEFAULT_PROVIDER = "google" as const;
export const AI_DEFAULT_MODEL_ID = "gemini-3.8-flash";

export function getAIModel() {
  const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  if (!apiKey) return null;

  const google = createGoogleGenerativeAI({ apiKey });

  return {
    provider: AI_DEFAULT_PROVIDER,
    modelId: AI_DEFAULT_MODEL_ID,
    model: google(AI_DEFAULT_MODEL_ID),
  };
}
