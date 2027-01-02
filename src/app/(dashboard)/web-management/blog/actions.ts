"use server";

import "server-only";
import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth/authorization";
import { createAdminClient } from "@/lib/supabase/admin";

type Row = Record<string, unknown>;
const isRecord = (value: unknown): value is Row =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);
const validUuid = (value: unknown): value is string =>
  typeof value === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
const slugify = (value: string) =>
  value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 70);
const allowedNodes = new Set([
  "doc", "paragraph", "heading", "text", "bulletList", "orderedList",
  "listItem", "blockquote", "codeBlock", "horizontalRule", "hardBreak",
  "image", "callout", "calloutBlock", "table", "tableRow", "tableHeader", "tableCell", "taskList", "taskItem",
]);
const allowedMarks = new Set(["bold", "italic", "underline", "strike", "code", "link"]);
const allowedCallouts = new Set(["info", "tip", "success", "warning", "danger"]);

function isSafeUrl(value: string, protocols: string[] = ["https:"]) {
  try {
    const url = new URL(value);
    return protocols.includes(url.protocol) && Boolean(url.hostname) &&
      !url.username && !url.password;
  } catch {
    return false;
  }
}

function normalizeSafeLinkUrl(value: string): string | null {
  let href = value.trim();
  if (!href || /[\u0000-\u001f\u007f\\]/.test(href)) return null;

  // Normalize common pasted domains that omit the protocol.
  if (/^(?:www\.)?[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*\.[a-z]{2,}(?::\d{1,5})?(?:[/?#][^\s]*)?$/i.test(href)) {
    href = "https://" + href;
  }

  // Keep internal routes and in-page anchors local to the portfolio.
  if (href.startsWith("#")) return href.length > 1 ? href : null;
  if (href.startsWith("/") && !href.startsWith("//")) {
    try {
      const url = new URL(href, "https://rikiiskandar.my.id");
      return url.origin === "https://rikiiskandar.my.id" ? href : null;
    } catch {
      return null;
    }
  }

  // Email and telephone links are safe, useful editorial link types.
  if (/^mailto:/i.test(href)) {
    return /^mailto:[^\s@]+@[^\s@]+\.[^\s@]+(?:\?[^\s]*)?$/i.test(href) ? href : null;
  }
  if (/^tel:/i.test(href)) {
    return /^tel:\+?[0-9().\-\s]{5,}$/i.test(href) ? href : null;
  }

  try {
    const url = new URL(href);
    if (!["https:", "http:"].includes(url.protocol) || !url.hostname ||
        url.username || url.password) return null;
    return url.toString();
  } catch {
    return null;
  }
}

function validateArticleContent(value: unknown) {
  if (!isRecord(value) || value.type !== "doc" || !Array.isArray(value.content)) {
    throw new Error("Struktur isi artikel tidak valid. Muat ulang editor dan periksa konten.");
  }

  let nodeCount = 0;
  let textLength = 0;

  const visit = (raw: unknown, depth: number): void => {
    if (!isRecord(raw) || typeof raw.type !== "string" || !allowedNodes.has(raw.type)) {
      throw new Error("Isi artikel mengandung blok yang tidak didukung.");
    }
    nodeCount += 1;
    if (nodeCount > 5000 || depth > 32) {
      throw new Error("Isi artikel terlalu kompleks. Pecah artikel menjadi beberapa bagian.");
    }

    if (raw.type === "text") {
      if (typeof raw.text !== "string") throw new Error("Teks artikel tidak valid.");
      textLength += raw.text.length;
      if (textLength > 150000) throw new Error("Isi artikel melebihi batas 150.000 karakter.");
    }

    if (raw.marks !== undefined) {
      if (!Array.isArray(raw.marks)) throw new Error("Format teks artikel tidak valid.");

      const safeMarks: Row[] = [];
      for (const mark of raw.marks) {
        if (!isRecord(mark) || typeof mark.type !== "string" || !allowedMarks.has(mark.type)) {
          throw new Error("Format teks artikel mengandung mark yang tidak didukung.");
        }

        if (mark.type === "link") {
          const href = isRecord(mark.attrs) ? mark.attrs.href : undefined;
          const safeHref = typeof href === "string" ? normalizeSafeLinkUrl(href) : null;

          // Do not block the whole article for a malformed pasted hyperlink.
          // Keep the text and other formatting; drop only the unsafe link mark.
          if (!safeHref) continue;

          safeMarks.push({
            ...mark,
            attrs: { ...(isRecord(mark.attrs) ? mark.attrs : {}), href: safeHref },
          });
          continue;
        }

        safeMarks.push(mark);
      }

      raw.marks = safeMarks;
    }

    const attrs = isRecord(raw.attrs) ? raw.attrs : {};
    if (raw.type === "heading") {
      // Tiptap's default heading level is 1. Older/imported JSON may omit it
      // or serialize it as a numeric string, so normalize before persistence.
      const level = attrs.level === undefined
        ? 1
        : typeof attrs.level === "string" && /^[1-4]$/.test(attrs.level)
          ? Number(attrs.level)
          : attrs.level;
      if (!Number.isInteger(level) || Number(level) < 1 || Number(level) > 4) {
        throw new Error("Level heading artikel tidak valid. Gunakan heading level 1–4.");
      }
      raw.attrs = { ...attrs, level: Number(level) };
    }
    if (raw.type === "heading" || raw.type === "paragraph") {
      if (attrs.textAlign !== undefined &&
          !["left", "center", "right", "justify"].includes(String(attrs.textAlign))) {
        throw new Error("Perataan teks artikel tidak valid.");
      }
    }
    if (raw.type === "taskItem" && attrs.checked !== undefined && typeof attrs.checked !== "boolean") {
      throw new Error("Status checklist artikel tidak valid.");
    }
    if (raw.type === "image") {
      const src = typeof attrs.src === "string" ? attrs.src.trim() : "";
      if (!src || !isSafeUrl(src)) {
        throw new Error("URL gambar tidak valid. Gunakan alamat HTTPS lengkap.");
      }
      raw.attrs = { ...attrs, src };
      if (attrs.alt !== undefined && (typeof attrs.alt !== "string" || attrs.alt.length > 180)) {
        throw new Error("Alt text gambar maksimal 180 karakter.");
      }
      if (attrs.width !== undefined &&
          (typeof attrs.width !== "string" || !/^(?:25|33|50|66|75|100)%$/.test(attrs.width))) {
        throw new Error("Ukuran gambar tidak valid. Pilih ukuran yang tersedia di editor.");
      }
      if (attrs.align !== undefined &&
          (typeof attrs.align !== "string" || !["left", "center", "right"].includes(attrs.align))) {
        throw new Error("Posisi gambar tidak valid.");
      }
      if (attrs.caption !== undefined &&
          (typeof attrs.caption !== "string" || attrs.caption.length > 240)) {
        throw new Error("Caption gambar maksimal 240 karakter.");
      }
      if (attrs.href !== undefined && attrs.href !== null &&
          (typeof attrs.href !== "string" || !isSafeUrl(attrs.href, ["https:", "http:"]))) {
        throw new Error("Tautan gambar harus berupa URL HTTP atau HTTPS yang valid.");
      }
    }
    if (raw.type === "callout" || raw.type === "calloutBlock") {
      if (attrs.variant !== undefined &&
          (typeof attrs.variant !== "string" || !allowedCallouts.has(attrs.variant))) {
        throw new Error("Jenis callout artikel tidak valid.");
      }
      if (attrs.title !== undefined &&
          (typeof attrs.title !== "string" || attrs.title.length > 100)) {
        throw new Error("Judul callout maksimal 100 karakter.");
      }
    }

    if (raw.content !== undefined) {
      if (!Array.isArray(raw.content)) throw new Error("Struktur blok artikel tidak valid.");
      for (const child of raw.content) visit(child, depth + 1);
    }
  };

  visit(value, 0);
  return value as Record<string, unknown>;
}

function extractText(node: unknown): string {
  if (!isRecord(node)) return "";
  if (typeof node.text === "string") return node.text;
  return Array.isArray(node.content) ? node.content.map(extractText).join(" ") : "";
}

function normalizeNames(value: unknown, maximum: number, maxLength: number, label: string) {
  if (!Array.isArray(value) || !value.every(
    (item) => typeof item === "string" && item.trim().length > 0 && item.trim().length <= maxLength,
  )) {
    throw new Error(`Daftar ${label.toLowerCase()} tidak valid.`);
  }

  const names = new Map<string, string>();
  for (const item of value as string[]) {
    const name = item.trim().replace(/\s+/g, " ");
    const slug = slugify(name);
    if (!slug) throw new Error(`Nama ${label.toLowerCase()} harus mengandung huruf atau angka.`);
    if (!names.has(slug)) names.set(slug, name);
  }
  if (names.size > maximum) throw new Error(`Maksimal ${maximum} ${label.toLowerCase()} per artikel.`);
  return [...names.values()];
}

async function getWebsiteId() {
  const admin = createAdminClient();
  const { data, error } = await admin.from("managed_websites")
    .select("id").eq("site_key", "personal-portfolio").single();
  if (error || !data) throw new Error("Website portfolio tidak ditemukan.");
  return data.id as string;
}

export async function saveBlogArticle(raw: unknown) {
  const { userId } = await requirePermission("blog.manage");
  try {
    if (!isRecord(raw)) throw new Error("Data artikel tidak valid.");

    const {
      id, title, slug, excerpt = "", content, status = "draft", scheduledAt = "",
      seoTitle = "", seoDescription = "", canonicalUrl = "", featuredImageUrl = "",
      featuredImageAlt = "", featured = false, categories = [], tags = [],
    } = raw;

    if ((id !== undefined && id !== "" && !validUuid(id)) ||
        typeof title !== "string" || !title.trim() || title.trim().length > 180 ||
        typeof slug !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 70 ||
        typeof excerpt !== "string" || excerpt.length > 320 ||
        !["draft", "published", "scheduled", "archived"].includes(String(status)) ||
        typeof scheduledAt !== "string" ||
        (scheduledAt !== "" && !Number.isFinite(Date.parse(scheduledAt))) ||
        (status === "scheduled" && (!scheduledAt || Date.parse(scheduledAt) <= Date.now())) ||
        typeof seoTitle !== "string" || seoTitle.length > 70 ||
        typeof seoDescription !== "string" || seoDescription.length > 160 ||
        typeof canonicalUrl !== "string" || (canonicalUrl !== "" && !isSafeUrl(canonicalUrl)) ||
        typeof featuredImageUrl !== "string" || (featuredImageUrl !== "" && !isSafeUrl(featuredImageUrl)) ||
        typeof featuredImageAlt !== "string" || featuredImageAlt.length > 180 ||
        typeof featured !== "boolean") {
      throw new Error("Periksa judul, slug, status, metadata SEO, dan isi artikel.");
    }

    const safeContent = validateArticleContent(content);
    const serializedContent = JSON.stringify(safeContent);
    if (new TextEncoder().encode(serializedContent).byteLength > 1_048_576) {
      throw new Error("Ukuran isi artikel melebihi batas 1 MB.");
    }
    const categoryNames = normalizeNames(categories, 10, 80, "Kategori");
    const tagNames = normalizeNames(tags, 30, 60, "Tag");
    const admin = createAdminClient();
    const websiteId = await getWebsiteId();
    const now = new Date().toISOString();
    const plainText = extractText(safeContent).replace(/\s+/g, " ").trim();
    if ((status === "published" || status === "scheduled") && plainText.length < 100) {
      throw new Error("Isi artikel harus memiliki minimal 100 karakter sebelum diterbitkan atau dijadwalkan.");
    }
    const readingMinutes = Math.min(120, Math.max(1,
      Math.ceil(plainText.split(/\s+/).filter(Boolean).length / 220)));

    let existing: { id: string; slug: string; status: string; published_at: string | null; title: string; excerpt: string; content: Record<string, unknown> } | null = null;
    if (id) {
      const { data, error } = await admin.from("blog_articles")
        .select("id,slug,status,published_at,title,excerpt,content").eq("id", id).eq("website_id", websiteId).single();
      if (error || !data) throw new Error("Artikel tidak ditemukan.");
      existing = data;
    }

    const payload = {
      website_id: websiteId,
      title: title.trim(),
      slug,
      excerpt: excerpt.trim(),
      content: safeContent,
      plain_text: plainText,
      featured_image_url: featuredImageUrl || null,
      featured_image_alt: featuredImageAlt.trim(),
      featured,
      author_name: "Riki Iskandar",
      author_url: "https://rikiiskandar.my.id",
      status,
      published_at: status === "published"
        ? (existing?.status === "published" ? existing.published_at : now)
        : status === "archived" ? existing?.published_at ?? null : null,
      scheduled_at: status === "scheduled" ? new Date(scheduledAt).toISOString() : null,
      seo_title: seoTitle.trim() || null,
      seo_description: seoDescription.trim() || null,
      canonical_url: canonicalUrl.trim() || null,
      reading_minutes: readingMinutes,
      updated_by: userId,
      updated_at: now,
    };

    let articleId: string;
    if (existing) {
      const { error: revisionError } = await admin.from("blog_article_revisions").insert({
        website_id: websiteId,
        article_id: existing.id,
        title: existing.title,
        excerpt: existing.excerpt,
        content: existing.content,
        reason: status === "published" ? "publish" : "manual",
        created_by: userId,
      });
      if (revisionError) throw new Error("Versi sebelumnya gagal diamankan. Artikel belum diperbarui.");

      if (existing.status === "published" && existing.slug !== slug) {
        const { error } = await admin.rpc("rename_blog_article_slug", {
          p_website_id: websiteId,
          p_article_id: existing.id,
          p_new_slug: slug,
        });
        if (error) throw new Error("Slug artikel published tidak berubah. Pastikan slug baru tersedia.");
      }

      const { error } = await admin.from("blog_articles")
        .update(payload).eq("id", existing.id).eq("website_id", websiteId);
      if (error) throw new Error("Artikel gagal diperbarui. Periksa kembali data dan slug.");
      articleId = existing.id;
    } else {
      const { data, error } = await admin.from("blog_articles")
        .insert({ ...payload, created_by: userId }).select("id").single();
      if (error || !data) throw new Error("Artikel gagal dibuat. Pastikan slug belum digunakan.");
      articleId = data.id as string;
    }

    const categoryIds: string[] = [];
    for (const name of categoryNames) {
      const categorySlug = slugify(name);
      const { data, error } = await admin.from("blog_categories")
        .upsert({ website_id: websiteId, name, slug: categorySlug }, { onConflict: "website_id,slug" })
        .select("id").single();
      if (error || !data) throw new Error("Artikel tersimpan, tetapi kategori gagal disiapkan. Periksa ulang sebelum menerbitkan.");
      categoryIds.push(data.id as string);
    }

    const tagIds: string[] = [];
    for (const name of tagNames) {
      const tagSlug = slugify(name);
      const { data, error } = await admin.from("blog_tags")
        .upsert({ website_id: websiteId, name, slug: tagSlug }, { onConflict: "website_id,slug" })
        .select("id").single();
      if (error || !data) throw new Error("Artikel tersimpan, tetapi tag gagal disiapkan. Periksa ulang sebelum menerbitkan.");
      tagIds.push(data.id as string);
    }

    const [
      { data: currentCategories, error: currentCategoriesError },
      { data: currentTags, error: currentTagsError },
    ] = await Promise.all([
      admin.from("blog_article_categories").select("category_id")
        .eq("website_id", websiteId).eq("article_id", articleId),
      admin.from("blog_article_tags").select("tag_id")
        .eq("website_id", websiteId).eq("article_id", articleId),
    ]);
    if (currentCategoriesError || currentTagsError) {
      throw new Error("Artikel tersimpan, tetapi relasi kategori dan tag tidak dapat diperiksa.");
    }

    const currentCategoryIds = (currentCategories ?? []).map((row) => row.category_id as string);
    const currentTagIds = (currentTags ?? []).map((row) => row.tag_id as string);
    const categoriesToAdd = categoryIds.filter((value) => !currentCategoryIds.includes(value));
    const tagsToAdd = tagIds.filter((value) => !currentTagIds.includes(value));
    const categoriesToRemove = currentCategoryIds.filter((value) => !categoryIds.includes(value));
    const tagsToRemove = currentTagIds.filter((value) => !tagIds.includes(value));

    // Add new links before removing stale ones so a failed insert never wipes existing taxonomy.
    if (categoriesToAdd.length) {
      const { error } = await admin.from("blog_article_categories").insert(
        categoriesToAdd.map((category_id) => ({ website_id: websiteId, article_id: articleId, category_id })),
      );
      if (error) throw new Error("Artikel tersimpan, tetapi kategori baru gagal ditautkan. Kategori sebelumnya tetap dipertahankan.");
    }
    if (tagsToAdd.length) {
      const { error } = await admin.from("blog_article_tags").insert(
        tagsToAdd.map((tag_id) => ({ website_id: websiteId, article_id: articleId, tag_id })),
      );
      if (error) throw new Error("Artikel tersimpan, tetapi tag baru gagal ditautkan. Tag sebelumnya tetap dipertahankan.");
    }
    if (categoriesToRemove.length) {
      const { error } = await admin.from("blog_article_categories")
        .delete().eq("website_id", websiteId).eq("article_id", articleId)
        .in("category_id", categoriesToRemove);
      if (error) throw new Error("Artikel tersimpan, tetapi sebagian kategori lama belum dapat dilepas.");
    }
    if (tagsToRemove.length) {
      const { error } = await admin.from("blog_article_tags")
        .delete().eq("website_id", websiteId).eq("article_id", articleId)
        .in("tag_id", tagsToRemove);
      if (error) throw new Error("Artikel tersimpan, tetapi sebagian tag lama belum dapat dilepas.");
    }

    const { error: auditError } = await admin.from("audit_logs").insert({
      actor_id: userId,
      action: existing ? "blog.article.updated" : "blog.article.created",
      resource_type: "blog_article",
      resource_id: articleId,
      outcome: "success",
      metadata: { status, slug, scheduled_at: payload.scheduled_at },
    });
    if (auditError) throw new Error("Artikel tersimpan, tetapi audit log gagal dicatat. Muat ulang halaman sebelum mengulangi aksi.");

    try {
      revalidatePath("/web-management/blog");
      revalidatePath("/blog");
      revalidatePath("/blog/" + slug);
      revalidatePath("/sitemap.xml");
      revalidatePath("/rss.xml");
    } catch {
      return {
        ok: true as const,
        articleId,
        warning: "Artikel tersimpan, tetapi pembaruan cache halaman belum selesai. Muat ulang halaman dalam beberapa saat.",
      };
    }
    return { ok: true as const, articleId };
  } catch (error) {
    return {
      ok: false as const,
      message: error instanceof Error
        ? error.message
        : "Artikel gagal disimpan. Silakan coba lagi.",
    };
  }
}

export async function listBlogMedia() {
  await requirePermission("blog.manage");
  const admin = createAdminClient();
  const websiteId = await getWebsiteId();
  const { data, error } = await admin.from("website_media")
    .select("id,file_name,mime_type,alt_text,storage_path")
    .eq("website_id", websiteId).is("deleted_at", null)
    .like("mime_type", "image/%").order("created_at", { ascending: false }).limit(120);

  if (error) throw new Error("Media Library tidak dapat dimuat.");
  return (data ?? []).map((item) => ({
    ...item,
    url: admin.storage.from("portfolio-media").getPublicUrl(item.storage_path).data.publicUrl,
  }));
}


export async function saveBlogRevision(raw: unknown) {
  const { userId } = await requirePermission("blog.manage");
  if (!isRecord(raw) || !validUuid(raw.articleId) ||
      typeof raw.title !== "string" || !raw.title.trim() || raw.title.trim().length > 180 ||
      typeof raw.excerpt !== "string" || raw.excerpt.length > 320 ||
      !["autosave", "manual", "publish", "restore"].includes(String(raw.reason))) {
    throw new Error("Data revisi artikel tidak valid.");
  }

  const content = validateArticleContent(raw.content);
  if (new TextEncoder().encode(JSON.stringify(content)).byteLength > 1_048_576) {
    throw new Error("Ukuran revisi melebihi batas 1 MB.");
  }

  const admin = createAdminClient();
  const websiteId = await getWebsiteId();
  const { data: article, error: articleError } = await admin.from("blog_articles")
    .select("id").eq("id", raw.articleId).eq("website_id", websiteId).maybeSingle();
  if (articleError || !article) throw new Error("Artikel tidak ditemukan.");

  if (raw.reason === "autosave") {
    const { data: latest, error: latestError } = await admin.from("blog_article_revisions")
      .select("created_at").eq("website_id", websiteId)
      .eq("article_id", raw.articleId).eq("reason", "autosave")
      .order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (latestError) throw new Error("Status autosave tidak dapat diperiksa.");
    if (latest && Date.now() - new Date(latest.created_at).getTime() < 4 * 60 * 1000) {
      return { saved: false, throttled: true };
    }
  }

  const { error: insertError } = await admin.from("blog_article_revisions").insert({
    website_id: websiteId,
    article_id: raw.articleId,
    title: raw.title.trim(),
    excerpt: raw.excerpt.trim(),
    content,
    reason: raw.reason,
    created_by: userId,
  });
  if (insertError) throw new Error("Versi artikel gagal disimpan.");

  if (raw.reason === "autosave") {
    const { data: keep } = await admin.from("blog_article_revisions")
      .select("created_at").eq("website_id", websiteId)
      .eq("article_id", raw.articleId).eq("reason", "autosave")
      .order("created_at", { ascending: false }).limit(30);
    const oldestKept = keep?.[keep.length - 1]?.created_at;
    if (oldestKept) {
      await admin.from("blog_article_revisions").delete()
        .eq("website_id", websiteId).eq("article_id", raw.articleId)
        .eq("reason", "autosave").lt("created_at", oldestKept);
    }
  } else {
    const { error: auditError } = await admin.from("audit_logs").insert({
      actor_id: userId,
      action: "blog.article.revision.created",
      resource_type: "blog_article",
      resource_id: raw.articleId,
      outcome: "success",
      metadata: { reason: raw.reason },
    });
    if (auditError) throw new Error("Versi tersimpan, tetapi audit log gagal dicatat.");
  }

  return { saved: true, throttled: false };
}

export async function listBlogRevisions(articleId: string) {
  await requirePermission("blog.manage");
  if (!validUuid(articleId)) throw new Error("ID artikel tidak valid.");
  const admin = createAdminClient();
  const websiteId = await getWebsiteId();
  const { data: article, error: articleError } = await admin.from("blog_articles")
    .select("id").eq("id", articleId).eq("website_id", websiteId).maybeSingle();
  if (articleError || !article) throw new Error("Artikel tidak ditemukan.");

  const { data, error } = await admin.from("blog_article_revisions")
    .select("id,title,excerpt,reason,created_by,created_at")
    .eq("website_id", websiteId).eq("article_id", articleId)
    .order("created_at", { ascending: false }).limit(50);
  if (error) throw new Error("Riwayat revisi tidak dapat dimuat.");
  return data ?? [];
}

export async function getBlogRevision(articleId: string, revisionId: string) {
  await requirePermission("blog.manage");
  if (!validUuid(articleId) || !validUuid(revisionId)) throw new Error("ID revisi tidak valid.");
  const admin = createAdminClient();
  const websiteId = await getWebsiteId();
  const { data, error } = await admin.from("blog_article_revisions")
    .select("id,title,excerpt,content,reason,created_at")
    .eq("website_id", websiteId).eq("article_id", articleId).eq("id", revisionId)
    .maybeSingle();
  if (error || !data) throw new Error("Versi artikel tidak ditemukan.");
  return data;
}


export async function saveBlogCategory(raw: unknown) {
  const { userId } = await requirePermission("blog.manage");
  if (!isRecord(raw) ||
      (raw.id !== undefined && raw.id !== "" && !validUuid(raw.id)) ||
      typeof raw.name !== "string" || !raw.name.trim() || raw.name.trim().length > 80 ||
      typeof raw.description !== "string" || raw.description.length > 300 ||
      typeof raw.seoTitle !== "string" || raw.seoTitle.length > 70 ||
      typeof raw.seoDescription !== "string" || raw.seoDescription.length > 160) {
    throw new Error("Periksa nama, deskripsi, dan metadata SEO kategori.");
  }

  const name = raw.name.trim().replace(/\s+/g, " ");
  const admin = createAdminClient();
  const websiteId = await getWebsiteId();
  let slug = slugify(name);
  if (!slug) throw new Error("Nama kategori harus mengandung huruf atau angka.");

  if (raw.id) {
    const { data: existing, error: readError } = await admin.from("blog_categories")
      .select("id,slug").eq("id", raw.id).eq("website_id", websiteId).maybeSingle();
    if (readError || !existing) throw new Error("Kategori tidak ditemukan.");
    slug = existing.slug;
    const { error } = await admin.from("blog_categories").update({
      name,
      description: raw.description.trim(),
      seo_title: raw.seoTitle.trim() || null,
      seo_description: raw.seoDescription.trim() || null,
      updated_at: new Date().toISOString(),
    }).eq("id", raw.id).eq("website_id", websiteId);
    if (error) throw new Error("Kategori gagal diperbarui.");
  } else {
    const { error } = await admin.from("blog_categories").insert({
      website_id: websiteId,
      name,
      slug,
      description: raw.description.trim(),
      seo_title: raw.seoTitle.trim() || null,
      seo_description: raw.seoDescription.trim() || null,
    });
    if (error) throw new Error("Kategori gagal dibuat. Pastikan slug belum digunakan.");
  }

  const { error: auditError } = await admin.from("audit_logs").insert({
    actor_id: userId,
    action: raw.id ? "blog.category.updated" : "blog.category.created",
    resource_type: "blog_category",
    resource_id: raw.id ?? slug,
    outcome: "success",
    metadata: { name, slug },
  });
  if (auditError) throw new Error("Kategori tersimpan, tetapi audit log gagal dicatat.");

  revalidatePath("/web-management/blog");
  revalidatePath("/web-management/blog/categories");
  revalidatePath("/blog");
  revalidatePath("/blog/category/" + slug);
  return slug;
}

export async function deleteBlogCategory(id: string) {
  const { userId } = await requirePermission("blog.manage");
  if (!validUuid(id)) throw new Error("ID kategori tidak valid.");
  const admin = createAdminClient();
  const websiteId = await getWebsiteId();
  const { data: category, error: readError } = await admin.from("blog_categories")
    .select("id,slug,name").eq("id", id).eq("website_id", websiteId).maybeSingle();
  if (readError || !category) throw new Error("Kategori tidak ditemukan.");

  const { count, error: usageError } = await admin.from("blog_article_categories")
    .select("article_id", { count: "exact", head: true })
    .eq("website_id", websiteId).eq("category_id", id);
  if (usageError) throw new Error("Penggunaan kategori tidak dapat diperiksa.");
  if ((count ?? 0) > 0) {
    throw new Error("Kategori masih digunakan oleh " + count + " artikel. Lepaskan kategori dari artikel terlebih dahulu.");
  }

  const { error } = await admin.from("blog_categories")
    .delete().eq("id", id).eq("website_id", websiteId);
  if (error) throw new Error("Kategori gagal dihapus.");

  const { error: auditError } = await admin.from("audit_logs").insert({
    actor_id: userId,
    action: "blog.category.deleted",
    resource_type: "blog_category",
    resource_id: id,
    outcome: "success",
    metadata: { name: category.name, slug: category.slug },
  });
  if (auditError) throw new Error("Kategori dihapus, tetapi audit log gagal dicatat.");
  revalidatePath("/web-management/blog");
  revalidatePath("/web-management/blog/categories");
  revalidatePath("/blog");
  revalidatePath("/blog/category/" + category.slug);
  return true;
}

export async function saveBlogTag(raw: unknown) {
  const { userId } = await requirePermission("blog.manage");
  if (!isRecord(raw) ||
      (raw.id !== undefined && raw.id !== "" && !validUuid(raw.id)) ||
      typeof raw.name !== "string" || !raw.name.trim() || raw.name.trim().length > 60) {
    throw new Error("Nama tag tidak valid. Maksimal 60 karakter.");
  }

  const name = raw.name.trim().replace(/\s+/g, " ");
  const slug = slugify(name);
  if (!slug) throw new Error("Nama tag harus mengandung huruf atau angka.");
  const admin = createAdminClient();
  const websiteId = await getWebsiteId();

  if (raw.id) {
    const { data: existing, error: readError } = await admin.from("blog_tags")
      .select("id,slug").eq("id", raw.id).eq("website_id", websiteId).maybeSingle();
    if (readError || !existing) throw new Error("Tag tidak ditemukan.");
    const { error } = await admin.from("blog_tags").update({ name })
      .eq("id", raw.id).eq("website_id", websiteId);
    if (error) throw new Error("Tag gagal diperbarui.");
    const { error: auditError } = await admin.from("audit_logs").insert({
      actor_id: userId,
      action: "blog.tag.updated",
      resource_type: "blog_tag",
      resource_id: raw.id,
      outcome: "success",
      metadata: { name, slug: existing.slug },
    });
    if (auditError) throw new Error("Tag tersimpan, tetapi audit log gagal dicatat.");
    revalidatePath("/web-management/blog");
    revalidatePath("/web-management/blog/tags");
    revalidatePath("/blog");
    revalidatePath("/blog/tag/" + existing.slug);
    return existing.slug as string;
  }

  const { error } = await admin.from("blog_tags").insert({ website_id: websiteId, name, slug });
  if (error) throw new Error("Tag gagal dibuat. Pastikan slug belum digunakan.");
  const { error: auditError } = await admin.from("audit_logs").insert({
    actor_id: userId,
    action: "blog.tag.created",
    resource_type: "blog_tag",
    resource_id: slug,
    outcome: "success",
    metadata: { name, slug },
  });
  if (auditError) throw new Error("Tag dibuat, tetapi audit log gagal dicatat.");
  revalidatePath("/web-management/blog");
  revalidatePath("/web-management/blog/tags");
  revalidatePath("/blog");
  return slug;
}

export async function deleteBlogTag(id: string) {
  const { userId } = await requirePermission("blog.manage");
  if (!validUuid(id)) throw new Error("ID tag tidak valid.");
  const admin = createAdminClient();
  const websiteId = await getWebsiteId();
  const { data: tag, error: readError } = await admin.from("blog_tags")
    .select("id,slug,name").eq("id", id).eq("website_id", websiteId).maybeSingle();
  if (readError || !tag) throw new Error("Tag tidak ditemukan.");

  const { count, error: usageError } = await admin.from("blog_article_tags")
    .select("article_id", { count: "exact", head: true })
    .eq("website_id", websiteId).eq("tag_id", id);
  if (usageError) throw new Error("Penggunaan tag tidak dapat diperiksa.");
  if ((count ?? 0) > 0) {
    throw new Error("Tag masih digunakan oleh " + count + " artikel. Lepaskan tag dari artikel terlebih dahulu.");
  }

  const { error } = await admin.from("blog_tags").delete().eq("id", id).eq("website_id", websiteId);
  if (error) throw new Error("Tag gagal dihapus.");
  const { error: auditError } = await admin.from("audit_logs").insert({
    actor_id: userId,
    action: "blog.tag.deleted",
    resource_type: "blog_tag",
    resource_id: id,
    outcome: "success",
    metadata: { name: tag.name, slug: tag.slug },
  });
  if (auditError) throw new Error("Tag dihapus, tetapi audit log gagal dicatat.");
  revalidatePath("/web-management/blog");
  revalidatePath("/web-management/blog/tags");
  revalidatePath("/blog");
  revalidatePath("/blog/tag/" + tag.slug);
  return true;
}
