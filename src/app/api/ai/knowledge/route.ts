import { NextResponse } from "next/server";
import { extractText, getDocumentProxy } from "unpdf";
import { hasPermission } from "@/lib/auth/authorization";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { embedAITexts, toHalfvecLiteral } from "@/lib/ai/embeddings";

export const runtime = "nodejs";
export const maxDuration = 60;

const BUCKET = "ai-knowledge";
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
const MAX_TEXT_CHARACTERS = 100_000;
const MAX_PDF_PAGES = 50;
const CHUNK_SIZE = 2_400;
const CHUNK_OVERLAP = 240;
const ALLOWED_TYPES = new Set(["application/pdf", "text/plain", "text/markdown"]);

async function getOwner() {
  if (!(await hasPermission("ai.use"))) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  return !error && typeof userId === "string" ? userId : null;
}

function splitText(value: string) {
  const text = value.replace(/\r\n?/g, "\n").replace(/[\t ]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  const chunks: string[] = [];
  let start = 0;
  while (start < text.length && chunks.length < 40) {
    let end = Math.min(start + CHUNK_SIZE, text.length);
    if (end < text.length) {
      const boundary = Math.max(
        text.lastIndexOf("\n", end),
        text.lastIndexOf(". ", end),
        text.lastIndexOf(" ", end - 100),
      );
      if (boundary > start + CHUNK_SIZE * 0.55) end = boundary + 1;
    }
    const chunk = text.slice(start, end).trim();
    if (chunk.length >= 20) chunks.push(chunk);
    if (end >= text.length) break;
    start = Math.max(start + 1, end - CHUNK_OVERLAP);
  }
  return chunks;
}

async function extractDocument(file: File, mimeType: string) {
  if (mimeType === "application/pdf") {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const pdf = await getDocumentProxy(bytes, { maxImageSize: 16_777_216 });
    try {
      if (pdf.numPages > MAX_PDF_PAGES) throw new Error("pdf_page_limit_exceeded");
      const pages = Array.from({ length: pdf.numPages }, (_, index) => index + 1);
      const result = await extractText(pdf, { pages, mergePages: true });
      const text = result.text;
      return { text, totalPages: result.totalPages };
    } finally {
      await pdf.loadingTask.destroy();
    }
  }

  const text = (await file.text()).slice(0, MAX_TEXT_CHARACTERS);
  return { text, totalPages: null };
}

export async function GET() {
  const ownerId = await getOwner();
  if (!ownerId) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const admin = createAdminClient();
  const { data, error } = await admin.from("ai_knowledge_sources")
    .select("id,title,file_name,mime_type,file_size,status,error_code,total_chunks,total_pages,created_at,updated_at")
    .eq("owner_id", ownerId).order("created_at", { ascending: false }).limit(50);
  if (error) return NextResponse.json({ error: "knowledge_list_failed" }, { status: 500 });
  return NextResponse.json({ sources: data ?? [] }, {
    headers: { "Cache-Control": "private, no-store" },
  });
}

export async function POST(request: Request) {
  const ownerId = await getOwner();
  if (!ownerId) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
    return NextResponse.json({ error: "embedding_provider_not_configured" }, { status: 503 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "invalid_upload" }, { status: 400 });
  }

  const file = form.get("file");
  const requestedTitle = form.get("title");
  if (!(file instanceof File) || file.size < 1 || file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ error: "file_size_invalid" }, { status: 400 });
  }

  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  const mimeType = extension === "pdf" ? "application/pdf"
    : extension === "md" || extension === "markdown" ? "text/markdown"
      : extension === "txt" ? "text/plain" : file.type;
  if (!ALLOWED_TYPES.has(mimeType)) {
    return NextResponse.json({ error: "file_type_not_supported" }, { status: 415 });
  }

  const safeFileName = file.name.normalize("NFKC").replace(/[^a-zA-Z0-9._-]+/g, "-").slice(-180) || "document";
  const fallbackTitle = safeFileName.replace(/\.[^.]+$/, "").slice(0, 160) || "Dokumen";
  const title = (typeof requestedTitle === "string" ? requestedTitle.trim() : "").slice(0, 160) || fallbackTitle;
  const admin = createAdminClient();
  const { count: sourceCount, error: sourceCountError } = await admin.from("ai_knowledge_sources")
    .select("id", { count: "exact", head: true }).eq("owner_id", ownerId);
  if (sourceCountError) return NextResponse.json({ error: "knowledge_quota_check_failed" }, { status: 503 });
  if ((sourceCount ?? 0) >= 25) return NextResponse.json({ error: "knowledge_document_limit_reached" }, { status: 429 });

  const sourceId = crypto.randomUUID();
  const storagePath = `${ownerId}/${sourceId}/${safeFileName}`;

  const { error: sourceError } = await admin.from("ai_knowledge_sources").insert({
    id: sourceId, owner_id: ownerId, title, file_name: safeFileName,
    mime_type: mimeType, storage_path: storagePath, file_size: file.size, status: "processing",
  });
  if (sourceError) return NextResponse.json({ error: "knowledge_source_create_failed" }, { status: 500 });

  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const { error: uploadError } = await admin.storage.from(BUCKET).upload(storagePath, bytes, {
      contentType: mimeType, upsert: false,
    });
    if (uploadError) throw new Error("storage_upload_failed");

    const extracted = await extractDocument(file, mimeType);
    const text = extracted.text.trim().slice(0, MAX_TEXT_CHARACTERS);
    if (text.length < 40) throw new Error("document_text_not_found");
    const chunks = splitText(text);
    if (!chunks.length) throw new Error("document_text_not_found");

    const vectors = await embedAITexts(chunks, "RETRIEVAL_DOCUMENT");
    const rows = chunks.map((content, index) => ({
      owner_id: ownerId, source_id: sourceId, chunk_index: index, content,
      embedding: toHalfvecLiteral(vectors[index]), embedding_model: "gemini-embedding-001",
    }));
    const { error: chunksError } = await admin.from("ai_knowledge_chunks").insert(rows);
    if (chunksError) throw new Error("knowledge_index_save_failed");

    const { data: source, error: updateError } = await admin.from("ai_knowledge_sources")
      .update({
        status: "ready", total_chunks: chunks.length, total_pages: extracted.totalPages,
        error_code: null, updated_at: new Date().toISOString(),
      })
      .eq("id", sourceId).eq("owner_id", ownerId)
      .select("id,title,file_name,mime_type,file_size,status,total_chunks,total_pages,created_at,updated_at")
      .single();
    if (updateError || !source) throw new Error("knowledge_status_update_failed");

    return NextResponse.json({ source }, { status: 201 });
  } catch (error) {
    await admin.storage.from(BUCKET).remove([storagePath]);
    await admin.from("ai_knowledge_chunks").delete().eq("source_id", sourceId).eq("owner_id", ownerId);
    await admin.from("ai_knowledge_sources").update({
      status: "failed",
      error_code: error instanceof Error ? error.message : "knowledge_ingestion_failed",
      updated_at: new Date().toISOString(),
    }).eq("id", sourceId).eq("owner_id", ownerId);
    const safeCode = error instanceof Error && [
      "pdf_page_limit_exceeded", "document_text_not_found", "storage_upload_failed",
      "knowledge_index_save_failed", "knowledge_status_update_failed",
    ].includes(error.message) ? error.message : "knowledge_ingestion_failed";
    return NextResponse.json({ error: safeCode }, { status: 422 });
  }
}

export async function DELETE(request: Request) {
  const ownerId = await getOwner();
  if (!ownerId) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const body = await request.json().catch(() => null);
  const id = typeof body?.id === "string" ? body.id : "";
  if (!id) return NextResponse.json({ error: "invalid_source_id" }, { status: 400 });

  const admin = createAdminClient();
  const { data: source, error: lookupError } = await admin.from("ai_knowledge_sources")
    .select("id,storage_path").eq("id", id).eq("owner_id", ownerId).maybeSingle();
  if (lookupError || !source) return NextResponse.json({ error: "knowledge_source_not_found" }, { status: 404 });

  const { error: storageError } = await admin.storage.from(BUCKET).remove([source.storage_path]);
  if (storageError) return NextResponse.json({ error: "knowledge_file_delete_failed" }, { status: 500 });

  const { error } = await admin.from("ai_knowledge_sources")
    .delete().eq("id", id).eq("owner_id", ownerId);
  if (error) return NextResponse.json({ error: "knowledge_source_delete_failed" }, { status: 500 });
  return NextResponse.json({ deleted: true });
}
