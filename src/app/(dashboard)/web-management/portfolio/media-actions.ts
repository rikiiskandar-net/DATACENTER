"use server";
import "server-only";
import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth/authorization";
import { createAdminClient } from "@/lib/supabase/admin";

const allowed = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"]);
const MAX_FILE_SIZE = 8 * 1024 * 1024;

async function getWebsiteId() {
  const admin = createAdminClient();
  const { data, error } = await admin.from("managed_websites").select("id").eq("site_key", "personal-portfolio").single();
  if (error || !data) throw new Error("Website tidak ditemukan.");
  return data.id;
}

function isValidImage(bytes: Buffer, mimeType: string) {
  if (mimeType === "image/jpeg") return bytes[0] === 0xff && bytes[1] === 0xd8;
  if (mimeType === "image/png") return bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (mimeType === "image/gif") return bytes.subarray(0, 3).toString() === "GIF";
  if (mimeType === "image/webp") return bytes.subarray(0, 4).toString() === "RIFF" && bytes.subarray(8, 12).toString() === "WEBP";
  if (mimeType === "image/avif") return bytes.subarray(4, 12).toString().includes("ftypavif");
  return false;
}

export async function listPortfolioMedia() {
  await requirePermission("portfolio.read");
  const admin = createAdminClient();
  const { data, error } = await admin.from("website_media").select("id,storage_path,file_name,mime_type,file_size,alt_text,created_at").eq("website_id", await getWebsiteId()).is("deleted_at", null).order("created_at", { ascending: false }).limit(200);
  if (error) throw new Error("Media library gagal dimuat.");
  return (data ?? []).map(item => ({ ...item, url: admin.storage.from("portfolio-media").getPublicUrl(item.storage_path).data.publicUrl }));
}

/** Creates a short-lived, one-use upload capability. The file itself never passes through a Server Action. */
export async function createPortfolioMediaUpload(input: { fileName: string; mimeType: string; fileSize: number; altText?: string }) {
  await requirePermission("portfolio.manage");
  if (!input || typeof input.fileName !== "string" || !input.fileName.trim() || input.fileName.length > 255 ||
      typeof input.mimeType !== "string" || !allowed.has(input.mimeType) ||
      !Number.isInteger(input.fileSize) || input.fileSize <= 0 || input.fileSize > MAX_FILE_SIZE ||
      (input.altText !== undefined && (typeof input.altText !== "string" || input.altText.length > 300))) {
    throw new Error("File gambar tidak valid atau ukuran melebihi 8 MB.");
  }
  const safeName = input.fileName.normalize("NFKD").replace(/[^a-zA-Z0-9._-]+/g, "-").slice(-120) || "image";
  const path = `personal-portfolio/${crypto.randomUUID()}-${safeName}`;
  const admin = createAdminClient();
  const { data, error } = await admin.storage.from("portfolio-media").createSignedUploadUrl(path, { upsert: false });
  if (error || !data?.token) throw new Error("Gagal menyiapkan upload gambar.");
  return { path, token: data.token };
}

/** Verifies the uploaded object server-side before creating its Media Library record. */
export async function completePortfolioMediaUpload(input: { path: string; fileName: string; mimeType: string; fileSize: number; altText?: string }) {
  const { userId } = await requirePermission("portfolio.manage");
  if (!input || typeof input.path !== "string" || !/^personal-portfolio\/[0-9a-f-]{36}-[a-zA-Z0-9._-]{1,120}$/.test(input.path) ||
      typeof input.fileName !== "string" || !input.fileName.trim() || input.fileName.length > 255 ||
      typeof input.mimeType !== "string" || !allowed.has(input.mimeType) ||
      !Number.isInteger(input.fileSize) || input.fileSize <= 0 || input.fileSize > MAX_FILE_SIZE ||
      (input.altText !== undefined && (typeof input.altText !== "string" || input.altText.length > 300))) {
    throw new Error("Data upload gambar tidak valid.");
  }

  const admin = createAdminClient();
  const storage = admin.storage.from("portfolio-media");
  const { data: file, error: downloadError } = await storage.download(input.path);
  if (downloadError || !file) throw new Error("File upload tidak ditemukan di Storage.");
  if (file.size !== input.fileSize || file.size > MAX_FILE_SIZE || file.type !== input.mimeType) {
    await storage.remove([input.path]);
    throw new Error("Ukuran atau format file tidak sesuai. Upload dibatalkan.");
  }
  const bytes = Buffer.from(await file.arrayBuffer());
  if (!isValidImage(bytes, input.mimeType)) {
    await storage.remove([input.path]);
    throw new Error("Isi file tidak cocok dengan format gambar yang dipilih.");
  }

  const { data, error } = await admin.from("website_media").insert({
    website_id: await getWebsiteId(), storage_path: input.path, file_name: input.fileName,
    mime_type: input.mimeType, file_size: bytes.length, alt_text: input.altText ?? "", created_by: userId,
  }).select("id,storage_path,file_name,mime_type,file_size,alt_text,created_at").single();
  if (error || !data) {
    await storage.remove([input.path]);
    throw new Error("Metadata media gagal disimpan.");
  }
  await admin.from("audit_logs").insert({ actor_id: userId, action: "portfolio.media.uploaded", resource_type: "website_media", resource_id: data.id, outcome: "success", metadata: { mime_type: data.mime_type, file_size: data.file_size } });
  revalidatePath("/web-management/portfolio/media");
  return { ...data, url: storage.getPublicUrl(input.path).data.publicUrl };
}

export async function deletePortfolioMedia(id: string) {
  const { userId } = await requirePermission("portfolio.manage");
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) throw new Error("Media tidak valid.");
  const admin = createAdminClient();
  const { data, error } = await admin.from("website_media").select("storage_path").eq("id", id).eq("website_id", await getWebsiteId()).is("deleted_at", null).single();
  if (error || !data) throw new Error("Media tidak ditemukan.");
  // Mark the database record as deleted first. This prevents an active row from
  // referencing a Storage object that has already been removed.
  const deletedAt = new Date().toISOString();
  const { data: markedDeleted, error: updateError } = await admin
    .from("website_media")
    .update({ deleted_at: deletedAt })
    .eq("id", id)
    .eq("website_id", await getWebsiteId())
    .is("deleted_at", null)
    .select("id")
    .maybeSingle();
  if (updateError || !markedDeleted) throw new Error("Metadata media gagal diperbarui.");

  const { error: removeError } = await admin.storage.from("portfolio-media").remove([data.storage_path]);
  if (removeError) {
    const { error: rollbackError } = await admin
      .from("website_media")
      .update({ deleted_at: null })
      .eq("id", id)
      .eq("deleted_at", deletedAt);
    if (rollbackError) {
      throw new Error("Media sudah disembunyikan, tetapi penghapusan file Storage gagal dan pemulihan metadata juga gagal. Perlu pemeriksaan administrator.");
    }
    throw new Error("File Storage gagal dihapus. Data media dipulihkan dan masih tersedia; silakan coba lagi.");
  }

  const { error: auditError } = await admin.from("audit_logs").insert({
    actor_id: userId, action: "portfolio.media.deleted", resource_type: "website_media",
    resource_id: id, outcome: "success", metadata: {},
  });
  if (auditError) throw new Error("Media sudah dihapus, tetapi audit log gagal disimpan.");
  revalidatePath("/web-management/portfolio/media");
}
