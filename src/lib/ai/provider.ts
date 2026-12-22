import "server-only";

import { createGroq } from "@ai-sdk/groq";
import { createGoogle } from "@ai-sdk/google";

export type AIProviderId = "groq" | "google";
export type AIModelOption = {
  provider: AIProviderId;
  providerLabel: string;
  model: string;
  label: string;
};

const MODEL_CATALOG: AIModelOption[] = [
  { provider: "groq", providerLabel: "Groq", model: "openai/gpt-oss-120b", label: "GPT-OSS 120B" },
  { provider: "google", providerLabel: "Google Gemini", model: "gemini-2.5-flash", label: "Gemini 2.5 Flash" },
];

export const AI_DEFAULT_PROVIDER: AIProviderId = "groq";
export const AI_DEFAULT_MODEL_ID = "openai/gpt-oss-120b";

function isProviderConfigured(provider: AIProviderId) {
  return provider === "groq"
    ? Boolean(process.env.GROQ_API_KEY)
    : Boolean(process.env.GOOGLE_GENERATIVE_AI_API_KEY);
}

export function getAvailableAIModels(): AIModelOption[] {
  return MODEL_CATALOG.filter((item) => isProviderConfigured(item.provider));
}

export function getDefaultAISelection(): Pick<AIModelOption, "provider" | "model"> | null {
  const available = getAvailableAIModels();
  const preferred = available.find((item) => item.provider === AI_DEFAULT_PROVIDER) ?? available[0];
  return preferred ? { provider: preferred.provider, model: preferred.model } : null;
}

export function getAIModel(providerId?: string, modelId?: string) {
  const defaultSelection = getDefaultAISelection();
  const provider = (providerId ?? defaultSelection?.provider) as AIProviderId | undefined;
  const selectedModel = modelId ?? defaultSelection?.model;
  if (!provider || !selectedModel || !isProviderConfigured(provider)) return null;

  const allowed = MODEL_CATALOG.find((item) => item.provider === provider && item.model === selectedModel);
  if (!allowed) return null;

  if (provider === "groq") {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) return null;
    const groq = createGroq({ apiKey });
    return { provider, modelId: selectedModel, model: groq(selectedModel) };
  }

  const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  if (!apiKey) return null;
  const google = createGoogle({ apiKey });
  return { provider, modelId: selectedModel, model: google(selectedModel) };
}
