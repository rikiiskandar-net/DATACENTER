import "server-only";

import { generateText, Output } from "ai";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAIModel } from "@/lib/ai/provider";

type MemoryCategory = "profile" | "preference" | "fact" | "project" | "decision" | "procedure";
type ExtractedMemory = { category: MemoryCategory; key: string; content: string; confidence: number; importance: number };

const CATEGORIES = new Set<MemoryCategory>(["profile","preference","fact","project","decision","procedure"]);
const SECRET_PATTERN = /(?:api[_ -]?key|access[_ -]?token|refresh[_ -]?token|password|passphrase|secret|private[_ -]?key|otp|one[- ]time code)/i;

function normalizeKey(value: string) {
  return value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 120);
}

export async function retrieveAIMemories(userId: string, query: string) {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("search_ai_memories", {
    target_owner_id: userId,\n    search_query: query.slice(0, 500),
    result_limit: 8,
  });
  if (error) {
    console.error("AI memory retrieval failed:", error.code);
    return [];
  }
  const memories = (data ?? []) as Array<{
    id: string; category: MemoryCategory; memory_key: string; content: string;
    confidence: number; importance: number;
  }>;
  if (memories.length) {
    await admin.from("ai_memories").update({ last_used_at: new Date().toISOString() })
      .eq("owner_id", userId).in("id", memories.map((item) => item.id));
  }
  return memories;
}

export async function captureAIMemories(input: {
  userId: string; conversationId: string; userMessage: string; assistantMessage: string;
}) {
  const admin = createAdminClient();
  const { data: settings } = await admin.from("ai_memory_settings")
    .select("auto_capture_enabled").eq("owner_id", input.userId).maybeSingle();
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
          content.length < 3 || content.length > 1200 || !normalizedKey ||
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
    const { error } = await admin.from("ai_memories").upsert(rows, { onConflict: "owner_id,normalized_key" });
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
  return data ?? [];
}
