import "server-only";

import { createGroq } from "@ai-sdk/groq";

export const AI_DEFAULT_PROVIDER = "groq" as const;
export const AI_DEFAULT_MODEL_ID = "llama-3.3-70b-versatile";

export function getAIModel() {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return null;

  const groq = createGroq({ apiKey });

  return {
    provider: AI_DEFAULT_PROVIDER,
    modelId: AI_DEFAULT_MODEL_ID,
    model: groq(AI_DEFAULT_MODEL_ID),
  };
}
