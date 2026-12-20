"use server";

import "server-only";
import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth/authorization";
import { createAdminClient } from "@/lib/supabase/admin";

const types = ["profile", "project", "gallery", "journal", "development_log"] as const;
const statuses = ["draft", "published", "scheduled", "archived", "trash"] as const;
function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
function validUuid(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

async function websiteId() {
  const admin = createAdminClient();
  const { data, error } = await admin.from("managed_websites").select("id").eq("site_key", "personal-portfolio").single();
  if (error || !data) throw new Error("Website portfolio tidak ditemukan.");
  return data.id;
}

export async function listPortfolioContent(contentType?: typeof types[number], status?: typeof statuses[number]) {
  await requirePermission("portfolio.read");
  const admin = createAdminClient();
  let query = admin.from("website_content").select("id,content_type,title,slug,excerpt,body,metadata,status,sort_order,published_at,scheduled_at,created_at,updated_at").eq("website_id", await websiteId()).order("sort_order").order("updated_at", { ascending: false }).limit(250);
  if (contentType) query = query.eq("content_type", contentType);
  if (status) query = query.eq("status", status);
  const { data, error } = await query;
  if (error) throw new Error("Konten portfolio gagal dimuat.");
  return data ?? [];
}

export async function savePortfolioContent(raw: unknown) {
  const { userId } = await requirePermission("portfolio.manage");
  if (!isRecord(raw)) throw new Error("Data konten tidak valid.");
  const contentType = raw.contentType;
  const title = raw.title;
  const slug = raw.slug;
  const excerpt = raw.excerpt ?? "";
  const body = raw.body ?? {};
  const metadata = raw.metadata ?? {};
  const status = raw.status ?? "draft";
  const sortOrder = raw.sortOrder ?? 0;
  const scheduledAt = raw.scheduledAt ?? "";
  if (!types.includes(contentType as typeof types[number]) ||
      typeof title !== "string" || !title.trim() || title.trim().length > 180 ||
      typeof slug !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 180 ||
      typeof excerpt !== "string" || excerpt.length > 500 ||
      !isRecord(body) || !isRecord(metadata) ||
      !statuses.includes(status as typeof statuses[number]) ||
      typeof sortOrder !== "number" || !Number.isInteger(sortOrder) || Math.abs(sortOrder) > 100000 ||
      (raw.id !== undefined && raw.id !== "" && !validUuid(raw.id)) ||
      (status === "scheduled" && (typeof scheduledAt !== "string" || Number.isNaN(Date.parse(scheduledAt)) || Date.parse(scheduledAt) <= Date.now()))) {
    throw new Error("Data konten tidak valid. Periksa judul, slug, dan isi.");
  }
  if (contentType === "profile" && slug !== "profile") throw new Error("Slug profil harus profile.");
  const input = { id: raw.id ? raw.id as string : undefined, contentType: contentType as typeof types[number], title: title.trim(), slug, excerpt, body, metadata, status: status as typeof statuses[number], sortOrder, scheduledAt: typeof scheduledAt === "string" ? scheduledAt : "" };
  const admin = createAdminClient();
  const now = new Date().toISOString();
  const payload = {
    website_id: await websiteId(), content_type: input.contentType, title: input.title, slug: input.slug,
    excerpt: input.excerpt, body: input.body, metadata: input.metadata, status: input.status,
    sort_order: input.sortOrder, updated_by: userId, updated_at: now,
    published_at: input.status === "published" ? now : null,
    scheduled_at: input.status === "scheduled" ? new Date(input.scheduledAt).toISOString() : null,
  };
  const result = input.id
    ? await admin.from("website_content").update(payload).eq("id", input.id).eq("website_id", payload.website_id).select("id").single()
    : await admin.from("website_content").insert({ ...payload, created_by: userId }).select("id").single();
  if (result.error || !result.data) throw new Error("Konten gagal disimpan. Pastikan slug belum digunakan.");
  await admin.from("audit_logs").insert({ actor_id: userId, action: input.id ? "portfolio.content.updated" : "portfolio.content.created", resource_type: "website_content", resource_id: result.data.id, outcome: "success", metadata: { content_type: input.contentType, status: input.status } });
  revalidatePath("/web-management/portfolio");
  revalidatePath("/");
  revalidatePath("/portfolio");
  return result.data.id;
}

export async function changePortfolioStatus(id: string, status: typeof statuses[number]) {
  const { userId } = await requirePermission("portfolio.manage");
  if (!validUuid(id) || !statuses.includes(status)) throw new Error("Operasi tidak valid.");
  const admin = createAdminClient();
  const siteId = await websiteId();
  const now = new Date().toISOString();
  const { error, data } = await admin.from("website_content").update({ status, updated_by: userId, updated_at: now, published_at: status === "published" ? now : null, scheduled_at: null }).eq("id", id).eq("website_id", siteId).select("id").single();
  if (error || !data) throw new Error("Status konten gagal diperbarui.");
  await admin.from("audit_logs").insert({ actor_id: userId, action: "portfolio.content.status_changed", resource_type: "website_content", resource_id: id, outcome: "success", metadata: { status } });
  revalidatePath("/web-management/portfolio");
  revalidatePath("/");
  revalidatePath("/portfolio");
}

export async function deletePortfolioContent(id: string) {
  await changePortfolioStatus(id, "trash");
}

export async function listPortfolioRevisions(){
  await requirePermission("portfolio.read");
  const admin=createAdminClient();
  const {data,error}=await admin.from("website_content_revisions").select("id,content_id,title,slug,status,created_at,changed_by").eq("website_id",await websiteId()).order("created_at",{ascending:false}).limit(100);
  if(error)throw new Error("Riwayat konten gagal dimuat.");
  return data??[];
}
export async function restorePortfolioRevision(revisionId:string){
  const {userId}=await requirePermission("portfolio.manage");
  if(!validUuid(revisionId))throw new Error("Versi konten tidak valid.");
  const admin=createAdminClient();const siteId=await websiteId();
  const {data:revision,error:readError}=await admin.from("website_content_revisions").select("content_id,title,slug,excerpt,body,metadata,sort_order").eq("id",revisionId).eq("website_id",siteId).single();
  if(readError||!revision)throw new Error("Versi konten tidak ditemukan.");
  const {data:restored,error}=await admin.from("website_content").update({title:revision.title,slug:revision.slug,excerpt:revision.excerpt,body:revision.body,metadata:revision.metadata,sort_order:revision.sort_order,status:"draft",published_at:null,scheduled_at:null,updated_by:userId,updated_at:new Date().toISOString()}).eq("id",revision.content_id).eq("website_id",siteId).select("id").maybeSingle();
  if(error||!restored)throw new Error("Versi konten gagal dipulihkan. Konten asal mungkin sudah dihapus.");
  await admin.from("audit_logs").insert({actor_id:userId,action:"portfolio.content.revision_restored",resource_type:"website_content",resource_id:revision.content_id,outcome:"success",metadata:{revision_id:revisionId}});
  revalidatePath("/web-management/portfolio");revalidatePath("/web-management/portfolio/history");revalidatePath("/portfolio");revalidatePath("/");
}
