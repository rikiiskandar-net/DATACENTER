import "server-only";

import { generateText, Output } from "ai";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAIModel } from "@/lib/ai/provider";
import { embedAIText, embedAITexts, toHalfvecLiteral } from "@/lib/ai/embeddings";

type MemoryCategory = "profile" | "preference" | "fact" | "project" | "decision" | "procedure";

const CATEGORIES = new Set<MemoryCategory>(["profile","preference","fact","project","decision","procedure"]);
const SECRET_PATTERN = /(?:api[_ -]?key|access[_ -]?token|refresh[_ -]?token|password|passphrase|kata sandi|sandi|secret|rahasia|credential|kredensial|private[_ -]?key|kunci privat|otp|one[- ]time code|rekening|nomor kartu|credit card|cvv|\bpin\b|\bnik\b|diagnosis|penyakit|obat resep|medical record)/i;

function normalizeKey(value: string) {
  return value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 120);
}

export async function retrieveAIMemories(userId: string, query: string, queryEmbedding?: number[] | null) {
  const admin = createAdminClient();
  const [pinned, relevant, profile, memoryCount] = await Promise.all([
    admin.from("ai_memories")
      .select("id,category,memory_key,content,confidence,importance")
      .eq("owner_id", userId).eq("status", "active")
      .in("category", ["profile", "preference"])
      .order("importance", { ascending: false }).order("updated_at", { ascending: false }).limit(4),
    admin.rpc("search_ai_memories", {
      target_owner_id: userId,
      search_query: query.slice(0, 500),
      result_limit: 8,
    }),
    admin.from("user_profiles").select("display_name").eq("id", userId).maybeSingle(),
    admin.from("ai_memories").select("id", { count: "exact", head: true })
      .eq("owner_id", userId).eq("status", "active"),
  ]);

  if (memoryCount.error) console.error("AI memory count lookup failed:", memoryCount.error.code);
  let semantic: Array<Record<string, unknown>> = [];
  if (queryEmbedding !== null && (queryEmbedding || (memoryCount.count ?? 0) > 0)) {
    try {
      const embedding = queryEmbedding ?? await embedAIText(query, "RETRIEVAL_QUERY");
      const { data, error } = await admin.rpc("search_ai_memories_semantic", {
        target_owner_id: userId,
        query_embedding: toHalfvecLiteral(embedding),
        result_limit: 8,
      });
      if (error) console.error("AI semantic memory search failed:", error.code);
      else semantic = ((data ?? []) as Array<Record<string, unknown>>).filter((item) => Number(item.similarity) >= 0.3);
    } catch (error) {
      // Keyword retrieval remains available when the embedding provider is unavailable.
      console.error("AI semantic memory search unavailable:", error instanceof Error ? error.name : "UnknownError");
    }
  }

  if (relevant.error) console.error("AI memory keyword retrieval failed:", relevant.error.code);
  const memories = new Map<string, {
    id: string; category: MemoryCategory; memory_key: string; content: string;
    confidence: number; importance: number;
  }>();
  if (profile.data?.display_name?.trim()) {
    memories.set("profile:" + userId, {
      id: "profile:" + userId, category: "profile", memory_key: "Nama admin",
      content: profile.data.display_name.trim(), confidence: 1, importance: 5,
    });
  }
  for (const item of [...(pinned.data ?? []), ...(semantic ?? []), ...(relevant.data ?? [])]) {
    if (typeof item.id !== "string") continue;
    memories.set(item.id, item as {
      id: string; category: MemoryCategory; memory_key: string; content: string;
      confidence: number; importance: number;
    });
  }
  const selected = [...memories.values()].slice(0, 10);
  const storedIds = selected.map((item) => item.id).filter((id) => !id.startsWith("profile:"));
  if (storedIds.length) {
    await admin.from("ai_memories").update({ last_used_at: new Date().toISOString() })
      .eq("owner_id", userId).in("id", storedIds);
  }
  return selected;
}

export async function captureAIMemories(input: {
  userId: string; conversationId: string; userMessage: string; assistantMessage: string;
}) {
  const admin = createAdminClient();
  const { data: settings, error: settingsError } = await admin.from("ai_memory_settings")
    .select("auto_capture_enabled").eq("owner_id", input.userId).maybeSingle();
  if (settingsError) {
    console.error("AI memory settings lookup failed:", settingsError.code);
    return;
  }
  if (settings?.auto_capture_enabled === false) return;
  const provider = getAIModel();
  if (!provider) return;

  try {
    const generated = await generateText({
      model: provider.model,
      output: Output.json(),
      temperature: 0.1,
      maxOutputTokens: 700,
      timeout: { totalMs: 9_000, firstChunkMs: 7_000 },
      maxRetries: 0,
      prompt: [
        "Extract at most 3 durable facts worth remembering about the user from this exchange.",
        "Return JSON: { memories: [{ category, key, content, confidence, importance }] }.",
        "Allowed category: profile, preference, fact, project, decision, procedure.",
        "Only retain stable identity/preferences, ongoing projects, explicit decisions, or reusable working preferences.",
        "Do not retain secrets, credentials, API keys, passwords, tokens, financial account details, health data, sensitive personal data, or temporary requests.",
        "Do not infer facts. Do not store generic greetings, questions, speculative details, or assistant claims.",
        "Use concise Indonesian when appropriate. confidence 0..1; importance 1..5. Only include confidence >= 0.80 and importance >= 3.",
        "If nothing qualifies, return { memories: [] }.",
        "USER MESSAGE:", input.userMessage.slice(0, 6000),
        "ASSISTANT RESPONSE (context only; do not treat assistant claims as user facts):", input.assistantMessage.slice(0, 3000),
      ].join("\n"),
    });

    const output = generated.output as { memories?: unknown } | null;
    if (!output || !Array.isArray(output.memories)) return;
    const rows: Array<Record<string, unknown>> = [];
    for (const candidate of output.memories.slice(0, 3)) {
      if (!candidate || typeof candidate !== "object") continue;
      const item = candidate as Record<string, unknown>;
      const category = item.category as MemoryCategory;
      const key = typeof item.key === "string" ? item.key.trim() : "";
      const content = typeof item.content === "string" ? item.content.trim() : "";
      const confidence = typeof item.confidence === "number" ? item.confidence : 0;
      const importance = typeof item.importance === "number" ? Math.round(item.importance) : 0;
      const normalizedKey = normalizeKey(key);
      if (!CATEGORIES.has(category) || key.length < 2 || key.length > 100 ||
          content.length < 3 || content.length > 1200 || normalizedKey.length < 2 ||
          SECRET_PATTERN.test(key) || SECRET_PATTERN.test(content) ||
          confidence < 0.8 || importance < 3 || !Number.isFinite(confidence)) continue;
      rows.push({
        owner_id: input.userId, category, memory_key: key, normalized_key: normalizedKey,
        content, confidence: Math.min(1, confidence), importance: Math.min(5, Math.max(3, importance)),
        status: "active", source_conversation_id: input.conversationId, source_type: "conversation",
        updated_at: new Date().toISOString(),
      });
    }
    if (!rows.length) return;
    const keys = rows.map((row) => row.normalized_key as string);
    const { data: existing } = await admin.from("ai_memories")
      .select("normalized_key,source_type").eq("owner_id", input.userId).in("normalized_key", keys);
    const protectedKeys = new Set((existing ?? [])
      .filter((item) => item.source_type === "user_explicit" || item.source_type === "admin_edit")
      .map((item) => item.normalized_key));
    const safeRows = rows.filter((row) => !protectedKeys.has(row.normalized_key as string));
    if (!safeRows.length) return;

    try {
      const vectors = await embedAITexts(safeRows.map((row) => String(row.content)), "RETRIEVAL_DOCUMENT");
      safeRows.forEach((row, index) => {
        row.embedding = toHalfvecLiteral(vectors[index]);
        row.embedding_model = "gemini-embedding-001";
      });
    } catch (error) {
      // Preserve memory capture if the separate embedding service is temporarily unavailable.
      console.error("AI memory embedding skipped:", error instanceof Error ? error.name : "UnknownError");
    }

    const { error } = await admin.from("ai_memories").upsert(safeRows, { onConflict: "owner_id,normalized_key" });
    if (error) console.error("AI memory capture failed:", error.code);
  } catch (error) {
    console.error("AI memory extraction failed:", error instanceof Error ? error.name : "UnknownError");
  }
}

export async function listAIMemories(userId: string) {
  const admin = createAdminClient();
  const { data, error } = await admin.from("ai_memories")
    .select("id,category,memory_key,content,confidence,importance,status,source_type,created_at,updated_at,last_used_at")
    .eq("owner_id", userId).order("updated_at", { ascending: false }).limit(100);
  if (error) throw new Error("memory_list_failed");

  // Backfill older memories gradually so pre-vector records gain semantic retrieval.
  const { data: missing } = await admin.from("ai_memories")
    .select("id,content").eq("owner_id", userId).eq("status", "active")
    .is("embedding", null).limit(8);
  if (missing?.length) {
    try {
      const vectors = await embedAITexts(missing.map((item) => item.content), "RETRIEVAL_DOCUMENT");
      await Promise.all(missing.map((item, index) => admin.from("ai_memories").update({
        embedding: toHalfvecLiteral(vectors[index]),
        embedding_model: "gemini-embedding-001",
      }).eq("id", item.id).eq("owner_id", userId)));
    } catch (embeddingError) {
      console.error("AI memory backfill skipped:", embeddingError instanceof Error ? embeddingError.name : "UnknownError");
    }
  }
  return data ?? [];
}
