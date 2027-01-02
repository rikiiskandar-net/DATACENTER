"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import NextImage from "next/image";
import { EditorContent, useEditor } from "@tiptap/react";
import type { JSONContent } from "@tiptap/core";
import { NodeSelection } from "@tiptap/pm/state";
import StarterKit from "@tiptap/starter-kit";
import { BlogImage } from "./blog-image-extension";
import { TableKit } from "@tiptap/extension-table";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import TextAlign from "@tiptap/extension-text-align";
import {
  listBlogMedia,
  listBlogRevisions,
  getBlogRevision,
  saveBlogArticle,
  saveBlogRevision,
} from "./actions";
import { BlogCallout } from "./blog-editor-extensions";
import { BlogHtmlImporter } from "./blog-html-importer";

type ArticleDraft = {
  id?: string;
  title: string;
  slug: string;
  excerpt: string;
  content: Record<string, unknown>;
  status: string;
  updated_at?: string | null;
  featured?: boolean;
  scheduled_at?: string | null;
  seo_title?: string | null;
  seo_description?: string | null;
  canonical_url?: string | null;
  featured_image_url?: string | null;
  featured_image_alt?: string;
  categories?: { name: string }[];
  tags?: { name: string }[];
};
type BlogMedia = { id: string; file_name: string; alt_text: string; url: string };
type BlogRevision = {
  id: string;
  title: string;
  excerpt: string;
  reason: "autosave" | "manual" | "publish" | "restore";
  created_at: string;
};
type LocalDraft = {
  title: string;
  slug: string;
  excerpt: string;
  content: Record<string, unknown>;
  status: string;
  featured: boolean;
  scheduledAt: string;
  seoTitle: string;
  seoDescription: string;
  canonicalUrl: string;
  image: string;
  imageAlt: string;
  categories: string;
  tags: string;
  savedAt: number;
};

const slugify = (value: string) =>
  value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 70);
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const revisionReasonLabels: Record<BlogRevision["reason"], string> = {
  autosave: "Autosave",
  manual: "Versi manual",
  publish: "Publikasi",
  restore: "Sebelum pemulihan",
};
function localDateTime(value: string) {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export function BlogArticleEditor({ initial }: { initial?: ArticleDraft }) {
  const router = useRouter();
  const [busy, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [dirty, setDirty] = useState(false);
  const [localSavedAt, setLocalSavedAt] = useState<number | null>(null);
  const [serverSavedAt, setServerSavedAt] = useState<number | null>(null);
  const [recovery, setRecovery] = useState<LocalDraft | null>(null);
  const [revisionsOpen, setRevisionsOpen] = useState(false);
  const [revisionsLoading, setRevisionsLoading] = useState(false);
  const [revisions, setRevisions] = useState<BlogRevision[]>([]);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [mediaMode, setMediaMode] = useState<"featured" | "inline">("featured");
  const [mediaLoading, setMediaLoading] = useState(false);
  const [mediaItems, setMediaItems] = useState<BlogMedia[]>([]);
  const [mediaSearch, setMediaSearch] = useState("");
  const [calloutVariant, setCalloutVariant] = useState("info");
  const [calloutTitle, setCalloutTitle] = useState("");
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; image: boolean } | null>(null);
  const [imageSelected, setImageSelected] = useState(false);
  const [htmlImportOpen, setHtmlImportOpen] = useState(false);

  const [title, setTitle] = useState(initial?.title ?? "");
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(initial?.slug));
  const [excerpt, setExcerpt] = useState(initial?.excerpt ?? "");
  const [status, setStatus] = useState(initial?.status ?? "draft");
  const [featured, setFeatured] = useState(initial?.featured ?? false);
  const [scheduledAt, setScheduledAt] = useState(
    initial?.scheduled_at ? localDateTime(initial.scheduled_at) : "",
  );
  const [seoTitle, setSeoTitle] = useState(initial?.seo_title ?? "");
  const [seoDescription, setSeoDescription] = useState(initial?.seo_description ?? "");
  const [canonicalUrl, setCanonicalUrl] = useState(initial?.canonical_url ?? "");
  const [image, setImage] = useState(initial?.featured_image_url ?? "");
  const [imageAlt, setImageAlt] = useState(initial?.featured_image_alt ?? "");
  const [categories, setCategories] = useState(
    (initial?.categories ?? []).map((item) => item.name).join(", "),
  );
  const [tags, setTags] = useState(
    (initial?.tags ?? []).map((item) => item.name).join(", "),
  );

  const dirtyRef = useRef(false);
  const snapshotRef = useRef<LocalDraft | null>(null);
  const draftKey = "datacenter:blog-editor:" + (initial?.id ?? "new");

  function markDirty() {
    dirtyRef.current = true;
    setDirty(true);
    setNotice("");
  }

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3, 4] } }),
      BlogImage.configure({ inline: false, allowBase64: false }),
      TableKit.configure({ table: { resizable: true } }),
      TaskList,
      TaskItem.configure({ nested: true }),
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      BlogCallout,
    ],
    content: initial?.content ?? { type: "doc", content: [{ type: "paragraph" }] },
    immediatelyRender: false,
    onUpdate: ({ editor: activeEditor }) => {
      markDirty();
      setImageSelected(activeEditor.isActive("image"));
    },
    onSelectionUpdate: ({ editor: activeEditor }) => {
      setImageSelected(activeEditor.isActive("image"));
    },
    editorProps: {
      attributes: {
        class: "blog-editor-content",
        spellcheck: "true",
        "aria-label": "Isi artikel",
      },
      handleDOMEvents: {
        contextmenu: (view, event) => {
          event.preventDefault();
          const mouseEvent = event as MouseEvent;
          const target = mouseEvent.target;
          const imageElement = target instanceof Element ? target.closest("img") : null;
          let imageContext = false;

          if (imageElement) {
            try {
              const domPosition = view.posAtDOM(imageElement, 0);
              const candidates = [domPosition, domPosition - 1];
              let imagePosition = candidates.find((position) =>
                position >= 0 && view.state.doc.nodeAt(position)?.type.name === "image"
              );

              if (imagePosition === undefined) {
                const coordinates = view.posAtCoords({
                  left: mouseEvent.clientX,
                  top: mouseEvent.clientY,
                });
                if (typeof coordinates?.pos === "number") {
                  imagePosition = [coordinates.pos, coordinates.pos - 1].find((position) =>
                    position >= 0 && view.state.doc.nodeAt(position)?.type.name === "image"
                  );
                }
              }

              if (imagePosition !== undefined) {
                view.dispatch(view.state.tr.setSelection(
                  NodeSelection.create(view.state.doc, imagePosition),
                ));
                imageContext = true;
              }
            } catch {
              imageContext = false;
            }
          }

          setImageSelected(imageContext);
          const menuWidth = 250;
          const menuHeight = imageContext ? 430 : 330;
          setContextMenu({
            x: Math.max(8, Math.min(mouseEvent.clientX, window.innerWidth - menuWidth - 8)),
            y: Math.max(8, Math.min(mouseEvent.clientY, window.innerHeight - menuHeight - 8)),
            image: imageContext,
          });
          return true;
        },
      },
    },
  });

  useEffect(() => {
    let recoveryTimer: number | undefined;
    try {
      const raw = window.localStorage.getItem(draftKey);
      if (!raw) return;
      const parsed = JSON.parse(raw) as LocalDraft;
      if (!parsed || typeof parsed.savedAt !== "number" ||
          !parsed.content || parsed.content.type !== "doc") {
        window.localStorage.removeItem(draftKey);
        return;
      }
      const lastSaved = initial?.updated_at ? new Date(initial.updated_at).getTime() : 0;
      if (!initial || parsed.savedAt > lastSaved) {
        recoveryTimer = window.setTimeout(() => setRecovery(parsed), 0);
      }
    } catch {
      window.localStorage.removeItem(draftKey);
    }
    return () => {
      if (recoveryTimer !== undefined) window.clearTimeout(recoveryTimer);
    };
  }, [draftKey, initial]);

  useEffect(() => {
    if (!editor || !dirty) return;
    const timer = window.setTimeout(() => {
      const snapshot: LocalDraft = {
        title, slug, excerpt, content: editor.getJSON() as Record<string, unknown>,
        status, featured, scheduledAt, seoTitle, seoDescription, canonicalUrl,
        image, imageAlt, categories, tags, savedAt: Date.now(),
      };
      snapshotRef.current = snapshot;
      try {
        window.localStorage.setItem(draftKey, JSON.stringify(snapshot));
        setLocalSavedAt(snapshot.savedAt);
      } catch {
        setNotice("Penyimpanan pemulihan lokal tidak tersedia pada browser ini.");
      }
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [
    editor, dirty, title, slug, excerpt, status, featured, scheduledAt,
    seoTitle, seoDescription, canonicalUrl, image, imageAlt, categories, tags, draftKey,
  ]);

  useEffect(() => {
    if (!initial?.id) return;
    const timer = window.setInterval(() => {
      const snapshot = snapshotRef.current;
      if (!dirtyRef.current || !snapshot) return;
      void saveBlogRevision({
        articleId: initial.id,
        title: snapshot.title,
        excerpt: snapshot.excerpt,
        content: snapshot.content,
        reason: "autosave",
      }).then((result) => {
        if (result.saved) setServerSavedAt(Date.now());
      }).catch((err: unknown) => {
        setNotice(err instanceof Error ? err.message : "Autosave server gagal.");
      });
    }, 5 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [initial?.id]);

  function applyLocalRecovery() {
    if (!recovery || !editor) return;
    setTitle(recovery.title);
    setSlug(recovery.slug);
    setSlugTouched(true);
    setExcerpt(recovery.excerpt);
    setStatus(recovery.status);
    setFeatured(recovery.featured);
    setScheduledAt(recovery.scheduledAt);
    setSeoTitle(recovery.seoTitle);
    setSeoDescription(recovery.seoDescription);
    setCanonicalUrl(recovery.canonicalUrl);
    setImage(recovery.image);
    setImageAlt(recovery.imageAlt);
    setCategories(recovery.categories);
    setTags(recovery.tags);
    editor.commands.setContent(recovery.content as JSONContent);
    setRecovery(null);
    markDirty();
  }

  function discardLocalRecovery() {
    window.localStorage.removeItem(draftKey);
    setRecovery(null);
  }

  async function openMedia(mode: "featured" | "inline" = "featured") {
    setMediaMode(mode);
    setMediaOpen(true);
    if (mediaItems.length) return;
    setMediaLoading(true);
    try {
      setMediaItems(await listBlogMedia());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Media Library gagal dimuat.");
    } finally {
      setMediaLoading(false);
    }
  }

  function insertImageFromUrl() {
    if (!editor) return;
    setContextMenu(null);
    const raw = window.prompt("Masukkan URL gambar HTTPS", "https://");
    if (raw === null) return;
    const src = raw.trim();
    try {
      const url = new URL(src);
      if (url.protocol !== "https:" || !url.hostname || url.username || url.password) throw new Error();
    } catch {
      setError("URL gambar harus berupa alamat HTTPS yang valid tanpa kredensial.");
      return;
    }
    editor.chain().focus().insertContent({
      type: "image",
      attrs: { src, alt: "", width: "100%", align: "center", caption: "", href: null },
    }).run();
    markDirty();
  }

  function updateImageAttributes(attrs: Record<string, unknown>) {
    if (!editor?.isActive("image")) return;
    editor.chain().focus().updateAttributes("image", attrs).run();
    markDirty();
  }

  function deleteSelectedImage() {
    if (!editor?.isActive("image")) return;
    editor.chain().focus().deleteSelection().run();
    setImageSelected(false);
    setContextMenu(null);
    markDirty();
  }

  function editImageLink() {
    if (!editor?.isActive("image")) return;
    setContextMenu(null);
    const current = editor.getAttributes("image").href as string | null;
    const raw = window.prompt("URL tujuan saat gambar diklik (kosongkan untuk menghapus)", current ?? "https://");
    if (raw === null) return;
    const href = raw.trim();
    if (!href) {
      updateImageAttributes({ href: null });
      return;
    }
    try {
      const url = new URL(href);
      if (!["https:", "http:"].includes(url.protocol) || !url.hostname || url.username || url.password) {
        throw new Error();
      }
    } catch {
      setError("Tautan gambar harus berupa URL HTTP atau HTTPS yang valid.");
      return;
    }
    updateImageAttributes({ href });
  }

  function editImageCaption() {
    if (!editor?.isActive("image")) return;
    setContextMenu(null);
    const current = editor.getAttributes("image").caption as string | null;
    const caption = window.prompt("Caption gambar", current ?? "");
    if (caption !== null) updateImageAttributes({ caption: caption.trim().slice(0, 240) });
  }

  function editImageAlt() {
    if (!editor?.isActive("image")) return;
    setContextMenu(null);
    const current = editor.getAttributes("image").alt as string | null;
    const raw = window.prompt("Deskripsi alternatif (alt text)", current ?? "");
    if (raw !== null) updateImageAttributes({ alt: raw.trim().slice(0, 180) });
  }

  function chooseMedia(item: BlogMedia) {
    const alt = item.alt_text || item.file_name;
    if (mediaMode === "inline") {
      editor?.chain().focus().insertContent({
        type: "image",
        attrs: { src: item.url, alt, width: "100%", align: "center", caption: "", href: null },
      }).run();
      markDirty();
    } else {
      setImage(item.url);
      setImageAlt(alt);
      markDirty();
    }
    setMediaOpen(false);
  }

  async function openRevisionHistory() {
    if (!initial?.id) {
      setNotice("Simpan artikel terlebih dahulu untuk membuat riwayat revisi.");
      return;
    }
    setRevisionsOpen(true);
    setRevisionsLoading(true);
    try {
      setRevisions(await listBlogRevisions(initial.id) as BlogRevision[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Riwayat revisi gagal dimuat.");
    } finally {
      setRevisionsLoading(false);
    }
  }

  async function saveManualRevision() {
    if (!initial?.id || !editor) return;
    setError("");
    setNotice("");
    try {
      await saveBlogRevision({
        articleId: initial.id,
        title,
        excerpt,
        content: editor.getJSON(),
        reason: "manual",
      });
      setNotice("Versi artikel berhasil disimpan ke riwayat revisi.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Versi artikel gagal disimpan.");
    }
  }

  async function restoreRevision(revision: BlogRevision) {
    if (!initial?.id || !editor) return;
    setError("");
    try {
      const selectedRevision = await getBlogRevision(initial.id, revision.id);
      await saveBlogRevision({
        articleId: initial.id,
        title,
        excerpt,
        content: editor.getJSON(),
        reason: "restore",
      });
      setTitle(selectedRevision.title);
      setExcerpt(selectedRevision.excerpt);
      editor.commands.setContent(selectedRevision.content as JSONContent);
      markDirty();
      setRevisionsOpen(false);
      setNotice("Versi lama dimuat ke editor. Klik Simpan artikel untuk menerapkannya.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Versi artikel gagal dipulihkan.");
    }
  }

  function save(preview = false) {
    if (!editor) return;
    setError("");
    setNotice("");
    const payload = {
      id: initial?.id,
      title, slug, excerpt, content: editor.getJSON(), status, featured,
      scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : "",
      seoTitle, seoDescription, canonicalUrl, featuredImageUrl: image,
      featuredImageAlt: imageAlt,
      categories: categories.split(",").map((item) => item.trim()).filter(Boolean),
      tags: tags.split(",").map((item) => item.trim()).filter(Boolean),
    };

    startTransition(async () => {
      try {
        const result = await saveBlogArticle(payload);
        if (!result.ok) {
          setError(result.message);
          return;
        }
        window.localStorage.removeItem(draftKey);
        dirtyRef.current = false;
        setDirty(false);
        if (result.warning) setNotice(result.warning);
        router.push(preview ? "/blog/preview/" + result.articleId : "/web-management/blog");
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Artikel gagal disimpan.");
      }
    });
  }

  function addLink() {
    if (!editor) return;
    const current = editor.getAttributes("link").href as string | undefined;
    const href = window.prompt("Masukkan URL tautan", current ?? "https://");
    if (href === null) return;
    let normalizedHref = href.trim();
    if (!normalizedHref) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      markDirty();
      return;
    }

    // Automatically complete a normal domain pasted without https://.
    if (/^(?:www\.)?[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*\.[a-z]{2,}(?::\d{1,5})?(?:[/?#][^\s]*)?$/i.test(normalizedHref)) {
      normalizedHref = "https://" + normalizedHref;
    }

    const hasUnsafeCharacters = /[\u0000-\u001f\u007f\\]/.test(normalizedHref);
    const isSafeLink = !hasUnsafeCharacters && (
      /^https?:\/\/[^\s/@?#]+(?:[^\s]*)?$/i.test(normalizedHref) ||
      (normalizedHref.startsWith("/") && !normalizedHref.startsWith("//")) ||
      (normalizedHref.startsWith("#") && normalizedHref.length > 1) ||
      /^mailto:[^\s@]+@[^\s@]+\.[^\s@]+(?:\?[^\s]*)?$/i.test(normalizedHref) ||
      /^tel:\+?[0-9().\-\s]{5,}$/i.test(normalizedHref)
    );
    if (!isSafeLink) {
      setError("Masukkan alamat web, email, nomor telepon, path internal, atau anchor yang valid.");
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href: normalizedHref }).run();
    markDirty();
  }

  function runContextAction(action: string) {
    if (!editor) return;
    setContextMenu(null);
    switch (action) {
      case "image": void openMedia("inline"); break;
      case "image-url": insertImageFromUrl(); break;
      case "link": addLink(); break;
      case "heading": editor.chain().focus().toggleHeading({ level: 2 }).run(); markDirty(); break;
      case "paragraph": editor.chain().focus().setParagraph().run(); markDirty(); break;
      case "bullet": editor.chain().focus().toggleBulletList().run(); markDirty(); break;
      case "task": editor.chain().focus().toggleTaskList().run(); markDirty(); break;
      case "quote": editor.chain().focus().toggleBlockquote().run(); markDirty(); break;
      case "code": editor.chain().focus().toggleCodeBlock().run(); markDirty(); break;
      case "table": editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(); markDirty(); break;
      case "divider": editor.chain().focus().setHorizontalRule().run(); markDirty(); break;
      default: break;
    }
  }

  const saveDisabled = busy || !title.trim() || !slugPattern.test(slug) ||
    !editor || (status === "scheduled" && !scheduledAt);

  return (
    <div className="blog-admin-editor">
      {error ? <p className="blog-admin-error" role="alert">{error}</p> : null}
      {notice ? <p className="blog-admin-notice" role="status">{notice}</p> : null}

      {recovery ? (
        <section className="blog-recovery-banner" role="status">
          <div>
            <strong>Draft lokal ditemukan</strong>
            <p>Browser menyimpan perubahan yang lebih baru dari artikel terakhir di server.</p>
          </div>
          <div>
            <button type="button" onClick={applyLocalRecovery}>Pulihkan draft</button>
            <button type="button" className="secondary" onClick={discardLocalRecovery}>Buang pemulihan</button>
          </div>
        </section>
      ) : null}

      <div className="blog-admin-editor-grid">
        <section className="blog-admin-editor-main">
          <label>Judul artikel
            <input value={title} maxLength={180} onChange={(event) => {
              setTitle(event.target.value);
              if (!slugTouched) setSlug(slugify(event.target.value));
              markDirty();
            }} placeholder="Tulis judul yang jelas dan menarik"/>
          </label>

          <label>Slug URL
            <div className="blog-admin-slug"><span>/blog/</span>
              <input value={slug} maxLength={70} onChange={(event) => {
                setSlugTouched(true);
                setSlug(slugify(event.target.value));
                markDirty();
              }} placeholder="slug-artikel"/>
            </div>
            <small>Huruf kecil, angka, dan tanda hubung. Maksimal 70 karakter.</small>
          </label>

          <label>Ringkasan artikel
            <textarea rows={3} maxLength={320} value={excerpt} onChange={(event) => {
              setExcerpt(event.target.value);
              markDirty();
            }} placeholder="Ringkasan singkat untuk halaman blog dan hasil pencarian."/>
          </label>

          <div className="blog-editor-toolbar" aria-label="Toolbar editor artikel">
            <button type="button" title="Undo" aria-label="Undo" onClick={() => editor?.chain().focus().undo().run()}>↶</button>
            <button type="button" title="Redo" aria-label="Redo" onClick={() => editor?.chain().focus().redo().run()}>↷</button>
            <span className="blog-toolbar-divider"/>
            <button type="button" title="Bold" aria-label="Bold" className={editor?.isActive("bold") ? "active" : ""} onClick={() => editor?.chain().focus().toggleBold().run()}><b>B</b></button>
            <button type="button" title="Italic" aria-label="Italic" className={editor?.isActive("italic") ? "active" : ""} onClick={() => editor?.chain().focus().toggleItalic().run()}><i>I</i></button>
            <button type="button" title="Underline" aria-label="Underline" className={editor?.isActive("underline") ? "active" : ""} onClick={() => editor?.chain().focus().toggleUnderline().run()}><u>U</u></button>
            <button type="button" title="Strikethrough" aria-label="Strikethrough" onClick={() => editor?.chain().focus().toggleStrike().run()}><s>S</s></button>
            <button type="button" title="Link" aria-label="Tambah atau ubah tautan" className={editor?.isActive("link") ? "active" : ""} onClick={addLink}>Link</button>
            <span className="blog-toolbar-divider"/>
            <button type="button" onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}>H2</button>
            <button type="button" onClick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()}>H3</button>
            <button type="button" onClick={() => editor?.chain().focus().toggleBulletList().run()}>• List</button>
            <button type="button" onClick={() => editor?.chain().focus().toggleOrderedList().run()}>1. List</button>
            <button type="button" onClick={() => editor?.chain().focus().toggleTaskList().run()}>☑ Task</button>
            <button type="button" onClick={() => editor?.chain().focus().toggleBlockquote().run()}>Quote</button>
            <button type="button" onClick={() => editor?.chain().focus().toggleCodeBlock().run()}>Code</button>
            <button type="button" onClick={() => editor?.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}>Table</button>
            <button type="button" onClick={() => void openMedia("inline")}>＋ Media</button>
            <button type="button" onClick={insertImageFromUrl}>URL gambar</button>
            <button type="button" className={htmlImportOpen ? "active" : ""} onClick={() => setHtmlImportOpen((value) => !value)}>{"</>"} HTML</button>
          </div>

          {htmlImportOpen && editor ? (
            <BlogHtmlImporter editor={editor} onApplied={() => { markDirty(); setHtmlImportOpen(false); setNotice("HTML berhasil dikonversi ke Visual Editor. Periksa lalu simpan artikel."); }} />
          ) : null}

          <div className="blog-editor-callout-controls">
            <select aria-label="Jenis callout" value={calloutVariant} onChange={(event) => setCalloutVariant(event.target.value)}>
              <option value="info">Info</option>
              <option value="tip">Tips</option>
              <option value="success">Berhasil</option>
              <option value="warning">Peringatan</option>
              <option value="danger">Penting</option>
            </select>
            <input aria-label="Judul callout" maxLength={100} value={calloutTitle} onChange={(event) => setCalloutTitle(event.target.value)} placeholder="Judul callout (opsional)"/>
            <button type="button" onClick={() => {
              editor?.chain().focus().insertContent({
                type: "callout",
                attrs: { variant: calloutVariant, title: calloutTitle.trim() },
                content: [{ type: "paragraph" }],
              }).run();
              markDirty();
            }}>＋ Callout</button>
            <span className="blog-editor-align-controls">
              <button type="button" aria-label="Rata kiri" onClick={() => editor?.chain().focus().setTextAlign("left").run()}>⇤</button>
              <button type="button" aria-label="Rata tengah" onClick={() => editor?.chain().focus().setTextAlign("center").run()}>↔</button>
              <button type="button" aria-label="Rata kanan" onClick={() => editor?.chain().focus().setTextAlign("right").run()}>⇥</button>
            </span>
          </div>

          <div className="blog-editor-surface"><EditorContent editor={editor}/></div>
          {imageSelected && editor?.isActive("image") ? (
            <section className="blog-image-controls" aria-label="Pengaturan gambar terpilih">
              <div>
                <strong>Pengaturan gambar</strong>
                <small>Atur ukuran, posisi, dan detail gambar.</small>
              </div>
              <label>Ukuran
                <select
                  value={String(editor.getAttributes("image").width ?? "100%")}
                  onChange={(event) => updateImageAttributes({ width: event.target.value })}
                >
                  <option value="25%">25%</option>
                  <option value="33%">33%</option>
                  <option value="50%">50%</option>
                  <option value="66%">66%</option>
                  <option value="75%">75%</option>
                  <option value="100%">100%</option>
                </select>
              </label>
              <label>Posisi
                <select
                  value={String(editor.getAttributes("image").align ?? "center")}
                  onChange={(event) => updateImageAttributes({ align: event.target.value })}
                >
                  <option value="left">Kiri</option>
                  <option value="center">Tengah</option>
                  <option value="right">Kanan</option>
                </select>
              </label>
              <button type="button" onClick={editImageAlt}>Alt text</button>
              <button type="button" onClick={editImageCaption}>Caption</button>
              <button type="button" onClick={editImageLink}>Tautkan gambar</button>
              <button type="button" className="danger" onClick={deleteSelectedImage}>Hapus gambar</button>
            </section>
          ) : null}
          {contextMenu ? (
            <div className="blog-editor-context-backdrop" onMouseDown={() => setContextMenu(null)}>
              <div
                className="blog-editor-context-menu"
                role="menu"
                aria-label="Menu konteks editor artikel"
                style={{ left: contextMenu.x, top: contextMenu.y }}
                onMouseDown={(event) => { event.preventDefault(); event.stopPropagation(); }}
              >
                {contextMenu.image ? (
                  <>
                    <span className="blog-editor-context-label">GAMBAR TERPILIH</span>
                    <button type="button" role="menuitem" onClick={editImageLink}>↗ <span>Tambah / ubah tautan</span></button>
                    <button type="button" role="menuitem" onClick={editImageCaption}>▤ <span>Ubah caption</span></button>
                    <button type="button" role="menuitem" onClick={editImageAlt}>A <span>Ubah alt text</span></button>
                    <button type="button" role="menuitem" onClick={deleteSelectedImage}>× <span>Hapus gambar</span></button>
                    <div className="blog-editor-context-separator"/>
                  </>
                ) : null}
                <span className="blog-editor-context-label">SISIPKAN</span>
                <button type="button" role="menuitem" onClick={() => runContextAction("image")}>▧ <span>Gambar dari Media Library</span></button>
                <button type="button" role="menuitem" onClick={() => runContextAction("image-url")}>↗ <span>Gambar dari URL</span></button>
                <button type="button" role="menuitem" onClick={() => runContextAction("link")}>↗ <span>Tautan</span></button>
                <button type="button" role="menuitem" onClick={() => runContextAction("table")}>▦ <span>Tabel 3 × 3</span></button>
                <div className="blog-editor-context-separator"/>
                <span className="blog-editor-context-label">FORMAT BLOK</span>
                <button type="button" role="menuitem" onClick={() => runContextAction("heading")}>H2 <span>Heading</span></button>
                <button type="button" role="menuitem" onClick={() => runContextAction("paragraph")}>¶ <span>Paragraf</span></button>
                <button type="button" role="menuitem" onClick={() => runContextAction("bullet")}>• <span>Bullet list</span></button>
                <button type="button" role="menuitem" onClick={() => runContextAction("task")}>☑ <span>Checklist</span></button>
                <button type="button" role="menuitem" onClick={() => runContextAction("quote")}>❝ <span>Blockquote</span></button>
                <button type="button" role="menuitem" onClick={() => runContextAction("code")}>{"</>"} <span>Code block</span></button>
                <button type="button" role="menuitem" onClick={() => runContextAction("divider")}>— <span>Garis pemisah</span></button>
              </div>
            </div>
          ) : null}
        </section>

        <aside className="blog-admin-editor-side">
          <section>
            <h3>Publikasi</h3>
            <label>Status
              <select value={status} onChange={(event) => { setStatus(event.target.value); markDirty(); }}>
                <option value="draft">Draft</option>
                <option value="published">Published sekarang</option>
                <option value="scheduled">Jadwalkan publikasi</option>
                <option value="archived">Archived</option>
              </select>
            </label>
            {status === "scheduled" ? (
              <label>Waktu publikasi
                <input type="datetime-local" value={scheduledAt} onChange={(event) => { setScheduledAt(event.target.value); markDirty(); }}/>
                <small>Mengikuti zona waktu perangkat. Artikel akan terbit otomatis maksimal sekitar satu menit setelah jadwal.</small>
              </label>
            ) : null}
            <p>Draft dan arsip tidak ditampilkan ke pengunjung atau mesin pencari.</p>
            <label className="blog-featured-toggle">
              <input type="checkbox" checked={featured} onChange={(event) => { setFeatured(event.target.checked); markDirty(); }}/>
              <span><strong>Artikel pilihan</strong><small>Tandai agar artikel dapat diprioritaskan pada area unggulan di halaman Blog.</small></span>
            </label>
          </section>

          <section>
            <h3>Taksonomi</h3>
            <label>Kategori<input value={categories} onChange={(event) => { setCategories(event.target.value); markDirty(); }} placeholder="AI, Programming, Technology"/></label>
            <small>Pisahkan beberapa kategori dengan koma.</small>
            <label>Tag<input value={tags} onChange={(event) => { setTags(event.target.value); markDirty(); }} placeholder="Next.js, Supabase, Tutorial"/></label>
            <small>Tag akan dibuat otomatis jika belum tersedia.</small>
          </section>

          <section>
            <h3>Gambar utama</h3>
            <label>URL gambar<input type="url" value={image} onChange={(event) => { setImage(event.target.value); markDirty(); }} placeholder="https://..."/></label>
            <button type="button" className="blog-media-open" onClick={() => void openMedia("featured")}>Pilih dari Media Library</button>
            <label>Alt text<input value={imageAlt} maxLength={180} onChange={(event) => { setImageAlt(event.target.value); markDirty(); }} placeholder="Deskripsi gambar"/></label>
          </section>

          <section>
            <h3>SEO</h3>
            <label>Canonical URL<input type="url" value={canonicalUrl} onChange={(event) => { setCanonicalUrl(event.target.value); markDirty(); }} placeholder="https://rikiiskandar.my.id/blog/slug-artikel"/><small>Biarkan kosong untuk menggunakan URL artikel ini.</small></label>
            <label>SEO title<input value={seoTitle} maxLength={70} onChange={(event) => { setSeoTitle(event.target.value); markDirty(); }} placeholder={title || "Judul di mesin pencari"}/><small>{seoTitle.length}/70</small></label>
            <label>Meta description<textarea rows={3} value={seoDescription} maxLength={160} onChange={(event) => { setSeoDescription(event.target.value); markDirty(); }} placeholder={excerpt || "Deskripsi untuk hasil pencarian"}/><small>{seoDescription.length}/160</small></label>
          </section>

          <section className="blog-seo-checklist">
            <h3>SEO checklist</h3>
            <p>{title.trim().length >= 20 ? "✓" : "○"} Judul deskriptif</p>
            <p>{excerpt.trim().length >= 50 ? "✓" : "○"} Ringkasan artikel</p>
            <p>{slugPattern.test(slug) ? "✓" : "○"} Slug rapi</p>
            <p>{seoDescription.trim().length >= 70 ? "✓" : "○"} Meta description</p>
            <p>{image && imageAlt.trim() ? "✓" : "○"} Gambar dan alt text</p>
            <p>{(editor?.getText().trim().length ?? 0) >= 300 ? "✓" : "○"} Konten informatif</p>
            <small>Checklist membantu pemeriksaan editorial, bukan jaminan peringkat Google.</small>
          </section>

          {initial?.id ? (
            <section className="blog-revision-tools">
              <h3>Riwayat & versi</h3>
              <p>Versi otomatis disimpan setiap 5 menit saat artikel berubah. Pemulihan mencakup judul, ringkasan, dan isi; slug, status, SEO, serta gambar utama tidak berubah.</p>
              <button type="button" onClick={() => void saveManualRevision()}>Simpan versi sekarang</button>
              <button type="button" className="secondary" onClick={() => void openRevisionHistory()}>Lihat riwayat revisi</button>
              {serverSavedAt ? <small>Autosave server terakhir: {new Date(serverSavedAt).toLocaleTimeString("id-ID")}</small> : null}
            </section>
          ) : (
            <section className="blog-revision-tools">
              <h3>Riwayat & versi</h3>
              <p>Setelah artikel pertama kali disimpan, riwayat revisi dan autosave server akan aktif. Draft lokal sudah aktif sekarang.</p>
            </section>
          )}
        </aside>
      </div>

      <div className="blog-admin-savebar">
        <Link href="/web-management/blog">Batal</Link>
        <span className="blog-save-status" role="status">
          {dirty ? localSavedAt ? "Pemulihan lokal tersimpan " + new Date(localSavedAt).toLocaleTimeString("id-ID") : "Ada perubahan belum disimpan" : "Tidak ada perubahan"}
        </span>
        <button type="button" className="blog-preview-open" disabled={saveDisabled} onClick={() => save(true)}>Simpan & pratinjau</button>
        <button type="button" disabled={saveDisabled} onClick={() => save(false)}>
          {busy ? "Menyimpan…" : status === "scheduled" ? "Simpan jadwal" : status === "published" ? "Simpan & publikasikan" : "Simpan artikel"}
        </button>
      </div>

      {mediaOpen ? (
        <div className="blog-editor-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setMediaOpen(false); }}>
          <section className="blog-editor-dialog blog-media-dialog" role="dialog" aria-modal="true" aria-labelledby="blog-media-title">
            <header>
              <div><span>PORTFOLIO ASSETS</span><h2 id="blog-media-title">{mediaMode === "inline" ? "Sisipkan gambar" : "Pilih gambar utama"}</h2></div>
              <button type="button" onClick={() => setMediaOpen(false)} aria-label="Tutup Media Library">×</button>
            </header>
            <input className="blog-media-search" value={mediaSearch} onChange={(event) => setMediaSearch(event.target.value)} placeholder="Cari nama file…"/>
            {mediaLoading ? <p>Memuat Media Library…</p> : (
              <div className="blog-media-grid">
                {mediaItems.filter((item) => item.file_name.toLowerCase().includes(mediaSearch.toLowerCase())).map((item) => (
                  <button type="button" key={item.id} className="blog-media-item" onClick={() => chooseMedia(item)}>
                    <NextImage src={item.url} alt={item.alt_text || item.file_name} width={320} height={220} unoptimized/>
                    <span>{item.file_name}</span>
                  </button>
                ))}
                {!mediaItems.length ? <p>Belum ada gambar. Unggah melalui Web Management → Portfolio → Media Library.</p> : null}
              </div>
            )}
          </section>
        </div>
      ) : null}

      {revisionsOpen ? (
        <div className="blog-editor-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setRevisionsOpen(false); }}>
          <section className="blog-editor-dialog blog-revision-dialog" role="dialog" aria-modal="true" aria-labelledby="blog-revision-title">
            <header>
              <div><span>ARTICLE HISTORY</span><h2 id="blog-revision-title">Riwayat revisi</h2></div>
              <button type="button" onClick={() => setRevisionsOpen(false)} aria-label="Tutup riwayat revisi">×</button>
            </header>
            {revisionsLoading ? <p>Memuat riwayat revisi…</p> : revisions.length ? (
              <div className="blog-revision-list">
                {revisions.map((revision) => (
                  <article key={revision.id}>
                    <div>
                      <strong>{revision.title}</strong>
                      <span>{revisionReasonLabels[revision.reason]} · {new Date(revision.created_at).toLocaleString("id-ID")}</span>
                      <p>{revision.excerpt || "Tanpa ringkasan"}</p>
                    </div>
                    <button type="button" onClick={() => void restoreRevision(revision)}>Muat ke editor</button>
                  </article>
                ))}
              </div>
            ) : <p>Belum ada riwayat revisi. Simpan versi manual atau lanjutkan menulis hingga autosave berjalan.</p>}
          </section>
        </div>
      ) : null}
    </div>
  );
}
