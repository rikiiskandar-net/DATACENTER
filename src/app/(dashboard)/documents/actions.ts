"use server";

import "server-only";
import { requirePermission } from "@/lib/auth/authorization";
import { createAdminClient } from "@/lib/supabase/admin";

const MAX_CONTENT_BYTES = 900_000;
const MAX_NODES = 12_000;
const ALLOWED_NODES = new Set(["doc","paragraph","text","heading","bulletList","orderedList","listItem","taskList","taskItem","blockquote","horizontalRule","hardBreak","codeBlock","table","tableRow","tableHeader","tableCell"]);
const ALLOWED_MARKS = new Set(["bold","italic","strike","underline","code","link"]);

type JsonNode = { type?: unknown; text?: unknown; content?: unknown; marks?: unknown; attrs?: unknown };

function validateDocument(value: unknown): value is JsonNode {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const root = value as JsonNode;
  if (root.type !== "doc") return false;
  let count = 0;
  const walk = (node: unknown, depth: number): boolean => {
    if (!node || typeof node !== "object" || Array.isArray(node) || depth > 30 || ++count > MAX_NODES) return false;
    const current = node as JsonNode;
    if (typeof current.type !== "string" || !ALLOWED_NODES.has(current.type)) return false;
    if (current.text !== undefined && typeof current.text !== "string") return false;
    if (current.marks !== undefined) {
      if (!Array.isArray(current.marks) || current.marks.length > 12) return false;
      for (const mark of current.marks) {
        if (!mark || typeof mark !== "object" || !ALLOWED_MARKS.has(String((mark as {type?:unknown}).type))) return false;
        const link = mark as {type?:string;attrs?:{href?:unknown}};
        if (link.type === "link") {
          const href = link.attrs?.href;
          if (typeof href !== "string" || href.length > 2048 || !/^https?:\/\//i.test(href)) return false;
        }
      }
    }
    if (current.content !== undefined) {
      if (!Array.isArray(current.content)) return false;
      return current.content.every((child) => walk(child, depth + 1));
    }
    return true;
  };
  return walk(value, 0) && new TextEncoder().encode(JSON.stringify(value)).byteLength <= MAX_CONTENT_BYTES;
}

function plainText(node: JsonNode): string {
  const chunks: string[] = [];
  const walk = (item: JsonNode) => {
    if (typeof item.text === "string") chunks.push(item.text);
    if (Array.isArray(item.content)) for (const child of item.content) walk(child as JsonNode);
    if (["paragraph","heading","listItem","taskItem","blockquote","codeBlock"].includes(String(item.type))) chunks.push("\n");
  };
  walk(node);
  return chunks.join("").replace(/\n{3,}/g, "\n\n").slice(0, 100_000);
}

function validId(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}
function validTitle(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.trim().length <= 180;
}

async function audit(userId: string, action: string, resourceId?: string) {
  const admin = createAdminClient();
  await admin.from("audit_logs").insert({
    actor_id: userId, action, resource_type: "document",
    resource_id: resourceId ?? null, outcome: "success", metadata: {},
  });
}

export async function listDocuments(filter: "all" | "favorites" | "recent" | "trash" = "all") {
  const { userId } = await requirePermission("documents.read");
  const admin = createAdminClient();
  let query = admin.from("documents")
    .select("id,title,plain_text,is_favorite,folder_id,created_at,updated_at,deleted_at")
    .eq("owner_id", userId)
    .order("updated_at", { ascending: false })
    .limit(100);
  if (filter === "favorites") query = query.eq("is_favorite", true).is("deleted_at", null);
  else if (filter === "trash") query = query.not("deleted_at", "is", null);
  else query = query.is("deleted_at", null);
  if (filter === "recent") query = query.limit(20);
  const { data, error } = await query;
  if (error) throw new Error("Documents could not be loaded.");
  return data ?? [];
}

export async function createDocument() {
  const { userId } = await requirePermission("documents.manage");
  const admin = createAdminClient();
  const content = { type: "doc", content: [{ type: "paragraph" }] };
  const { data, error } = await admin.from("documents").insert({
    owner_id: userId, title: "Untitled document", content, plain_text: "",
  }).select("id,title,content,updated_at").single();
  if (error || !data) throw new Error("Document could not be created.");
  await audit(userId, "documents.created", data.id);
  return data;
}

export async function getDocument(id: string) {
  const { userId } = await requirePermission("documents.read");
  if (!validId(id)) throw new Error("Invalid document.");
  const admin = createAdminClient();
  const { data, error } = await admin.from("documents")
    .select("id,title,content,updated_at,is_favorite,folder_id")
    .eq("id", id).eq("owner_id", userId).is("deleted_at", null).maybeSingle();
  if (error || !data) throw new Error("Document not found.");
  return data;
}

export async function saveDocument(input: {id:string; title:string; content:unknown; expectedUpdatedAt:string}) {
  const { userId } = await requirePermission("documents.manage");
  if (!validId(input?.id) || !validTitle(input?.title) || !validateDocument(input?.content) ||
      typeof input?.expectedUpdatedAt !== "string" || Number.isNaN(Date.parse(input.expectedUpdatedAt))) {
    throw new Error("Invalid document data.");
  }
  const admin = createAdminClient();
  const now = new Date().toISOString();
  const { data, error } = await admin.from("documents").update({
    title: input.title.trim(), content: input.content, plain_text: plainText(input.content), updated_at: now,
  }).eq("id", input.id).eq("owner_id", userId).eq("updated_at", input.expectedUpdatedAt)
    .is("deleted_at", null).select("id,updated_at").maybeSingle();
  if (error) throw new Error("Document could not be saved.");
  if (!data) throw new Error("CONFLICT");
  return { updatedAt: data.updated_at };
}

export async function renameDocument(id: string, title: string) {
  const { userId } = await requirePermission("documents.manage");
  if (!validId(id) || !validTitle(title)) throw new Error("Invalid document details.");
  const admin = createAdminClient();
  const { data, error } = await admin.from("documents").update({ title: title.trim(), updated_at: new Date().toISOString() })
    .eq("id", id).eq("owner_id", userId).is("deleted_at", null).select("id").maybeSingle();
  if (error || !data) throw new Error("Document not found or could not be renamed.");
  return { success: true };
}

export async function toggleFavorite(id: string, favorite: boolean) {
  const { userId } = await requirePermission("documents.manage");
  if (!validId(id) || typeof favorite !== "boolean") throw new Error("Invalid document.");
  const admin = createAdminClient();
  const { data, error } = await admin.from("documents").update({ is_favorite: favorite, updated_at: new Date().toISOString() })
    .eq("id", id).eq("owner_id", userId).is("deleted_at", null).select("id").maybeSingle();
  if (error || !data) throw new Error("Document not found or favorite status could not be updated.");
  return { success: true };
}

export async function trashDocument(id: string) {
  const { userId } = await requirePermission("documents.manage");
  if (!validId(id)) throw new Error("Invalid document.");
  const admin = createAdminClient();
  const { data, error } = await admin.from("documents").update({ deleted_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq("id", id).eq("owner_id", userId).is("deleted_at", null).select("id").maybeSingle();
  if (error || !data) throw new Error("Document not found or could not be moved to Trash.");
  await audit(userId, "documents.trashed", id);
  return { success: true };
}

export async function restoreDocument(id: string) {
  const { userId } = await requirePermission("documents.manage");
  if (!validId(id)) throw new Error("Invalid document.");
  const admin = createAdminClient();
  const { data, error } = await admin.from("documents").update({ deleted_at: null, updated_at: new Date().toISOString() })
    .eq("id", id).eq("owner_id", userId).not("deleted_at", "is", null).select("id").maybeSingle();
  if (error || !data) throw new Error("Document not found in Trash or could not be restored.");
  return { success: true };
}

export async function getLatestDocumentRevision(id: string) {
  const { userId } = await requirePermission("documents.manage");
  if (!validId(id)) throw new Error("Invalid document.");
  const admin = createAdminClient();
  const { data, error } = await admin.from("documents").select("updated_at")
    .eq("id", id).eq("owner_id", userId).is("deleted_at", null).maybeSingle();
  if (error || !data) throw new Error("Document revision could not be loaded.");
  return { updatedAt: data.updated_at };
}
