import "server-only";

import { embed, embedMany } from "ai";
import { google } from "@ai-sdk/google";

export const AI_EMBEDDING_MODEL = "gemini-embedding-001";
export const AI_EMBEDDING_DIMENSIONS = 3072;

type EmbeddingTask = "RETRIEVAL_QUERY" | "RETRIEVAL_DOCUMENT" | "SEMANTIC_SIMILARITY";

function getEmbeddingModel() {
  if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
    throw new Error("ai_embedding_provider_not_configured");
  }
  return google.embedding(AI_EMBEDDING_MODEL);
}

export async function embedAIText(
  value: string,
  taskType: EmbeddingTask = "RETRIEVAL_QUERY",
): Promise<number[]> {
  const normalized = value.trim().slice(0, 12_000);
  if (!normalized) throw new Error("ai_embedding_input_empty");

  const result = await embed({
    model: getEmbeddingModel(),
    value: normalized,
    maxRetries: 0,
    providerOptions: { google: { taskType } },
  });

  if (result.embedding.length !== AI_EMBEDDING_DIMENSIONS) {
    throw new Error("ai_embedding_dimension_mismatch");
  }
  return result.embedding;
}

export async function embedAITexts(
  values: string[],
  taskType: EmbeddingTask = "RETRIEVAL_DOCUMENT",
): Promise<number[][]> {
  const normalized = values.map((value) => value.trim().slice(0, 12_000));
  if (!normalized.length) return [];
  if (normalized.some((value) => !value)) throw new Error("ai_embedding_input_empty");

  const result = await embedMany({
    model: getEmbeddingModel(),
    values: normalized,
    maxRetries: 0,
    maxParallelCalls: 2,
    providerOptions: { google: { taskType } },
  });

  if (result.embeddings.some((item) => item.length !== AI_EMBEDDING_DIMENSIONS)) {
    throw new Error("ai_embedding_dimension_mismatch");
  }
  return result.embeddings;
}

export function toHalfvecLiteral(embedding: number[]) {
  if (embedding.length !== AI_EMBEDDING_DIMENSIONS || embedding.some((value) => !Number.isFinite(value))) {
    throw new Error("ai_embedding_invalid_vector");
  }
  return `[${embedding.join(",")}]`;
}
