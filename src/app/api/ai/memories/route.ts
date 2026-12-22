import { NextResponse } from "next/server";
import { hasPermission } from "@/lib/auth/authorization";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { listAIMemories } from "@/lib/ai/memory";
import { embedAIText, toHalfvecLiteral } from "@/lib/ai/embeddings";

export const runtime = "nodejs";

async function getOwner() {
  if (!(await hasPermission("ai.use"))) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (error || typeof userId !== "string") return null;
  return userId;
}

const SECRET_PATTERN = /(?:api[_ -]?key|access[_ -]?token|refresh[_ -]?token|password|passphrase|kata sandi|sandi|secret|rahasia|credential|kredensial|private[_ -]?key|kunci privat|otp|one[- ]time code|rekening|nomor kartu|credit card|cvv|\bpin\b|\bnik\b|diagnosis|penyakit|obat resep|medical record)/i;
function normalizeKey(value: string) {
  return value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 120);
}

export async function GET() {
  const ownerId = await getOwner();
  if (!ownerId) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const admin = createAdminClient();
  const [memories, settings] = await Promise.all([
    listAIMemories(ownerId),
    admin.from("ai_memory_settings").select("auto_capture_enabled").eq("owner_id", ownerId).maybeSingle(),
  ]);
  return NextResponse.json({
    memories,
    autoCaptureEnabled: settings.data?.auto_capture_enabled ?? true,
  }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  const ownerId = await getOwner();
  if (!ownerId) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const body = await request.json().catch(() => null);
  const category = body?.category;
  const key = typeof body?.key === "string" ? body.key.trim() : "";
  const content = typeof body?.content === "string" ? body.content.trim() : "";
  const categories = ["profile","preference","fact","project","decision","procedure"];
  const normalizedKey = normalizeKey(key);
  if (!categories.includes(category) || key.length < 2 || key.length > 100 ||
      content.length < 3 || content.length > 1200 || !normalizedKey ||
      SECRET_PATTERN.test(key) || SECRET_PATTERN.test(content)) {
    return NextResponse.json({ error: "invalid_memory" }, { status: 400 });
  }
  const admin = createAdminClient();
  let embeddingFields: { embedding?: string; embedding_model?: string } = {};
  try {
    embeddingFields = {
      embedding: toHalfvecLiteral(await embedAIText(content, "RETRIEVAL_DOCUMENT")),
      embedding_model: "gemini-embedding-001",
    };
  } catch (error) {
    console.error("Explicit AI memory embedding skipped:", error instanceof Error ? error.name : "UnknownError");
  }
  const { data, error } = await admin.from("ai_memories").upsert({
    owner_id: ownerId, category, memory_key: key, normalized_key: normalizedKey,
    content, confidence: 1, importance: 4, status: "active", source_type: "user_explicit",
    ...embeddingFields,
    updated_at: new Date().toISOString(),
  }, { onConflict: "owner_id,normalized_key" })
    .select("id,category,memory_key,content,confidence,importance,status,source_type,created_at,updated_at,last_used_at")
    .single();
  if (error || !data) return NextResponse.json({ error: "memory_save_failed" }, { status: 500 });
  return NextResponse.json({ memory: data }, { status: 201 });
}

export async function PATCH(request: Request) {
  const ownerId = await getOwner();
  if (!ownerId) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const body = await request.json().catch(() => null);
  const admin = createAdminClient();

  if (typeof body?.autoCaptureEnabled === "boolean") {
    const { error } = await admin.from("ai_memory_settings").upsert({
      owner_id: ownerId, auto_capture_enabled: body.autoCaptureEnabled,
      updated_at: new Date().toISOString(),
    });
    if (error) return NextResponse.json({ error: "memory_settings_save_failed" }, { status: 500 });
    return NextResponse.json({ autoCaptureEnabled: body.autoCaptureEnabled });
  }

  const id = typeof body?.id === "string" ? body.id : "";
  const category = body?.category;
  const key = typeof body?.key === "string" ? body.key.trim() : "";
  const content = typeof body?.content === "string" ? body.content.trim() : "";
  const categories = ["profile","preference","fact","project","decision","procedure"];
  const normalizedKey = normalizeKey(key);
  if (!id || !categories.includes(category) || key.length < 2 || key.length > 100 ||
      content.length < 3 || content.length > 1200 || !normalizedKey ||
      SECRET_PATTERN.test(key) || SECRET_PATTERN.test(content)) {
    return NextResponse.json({ error: "invalid_memory" }, { status: 400 });
  }
  let embeddingFields: { embedding?: string | null; embedding_model?: string | null } = {
    embedding: null,
    embedding_model: null,
  };
  try {
    embeddingFields = {
      embedding: toHalfvecLiteral(await embedAIText(content, "RETRIEVAL_DOCUMENT")),
      embedding_model: "gemini-embedding-001",
    };
  } catch (error) {
    console.error("Edited AI memory embedding skipped:", error instanceof Error ? error.name : "UnknownError");
  }
  const { data, error } = await admin.from("ai_memories").update({
    category, memory_key: key, normalized_key: normalizedKey, content,
    source_type: "admin_edit", confidence: 1, ...embeddingFields,
    updated_at: new Date().toISOString(),
  }).eq("id", id).eq("owner_id", ownerId)
    .select("id,category,memory_key,content,confidence,importance,status,source_type,created_at,updated_at,last_used_at")
    .maybeSingle();
  if (error || !data) return NextResponse.json({ error: "memory_update_failed" }, { status: 404 });
  return NextResponse.json({ memory: data });
}

export async function DELETE(request: Request) {
  const ownerId = await getOwner();
  if (!ownerId) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const body = await request.json().catch(() => null);
  const id = typeof body?.id === "string" ? body.id : "";
  if (!id) return NextResponse.json({ error: "invalid_memory_id" }, { status: 400 });
  const admin = createAdminClient();
  const { error } = await admin.from("ai_memories").delete().eq("id", id).eq("owner_id", ownerId);
  if (error) return NextResponse.json({ error: "memory_delete_failed" }, { status: 500 });
  return NextResponse.json({ success: true });
}
