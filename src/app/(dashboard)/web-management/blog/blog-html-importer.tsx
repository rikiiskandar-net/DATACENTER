"use client";

import type { Editor } from "@tiptap/core";
import { useId, useRef, useState, type ChangeEvent } from "react";

const MAX_HTML_BYTES = 1_500_000;

const allowedTags = new Set([
  "h1", "h2", "h3", "h4", "p", "br", "hr",
  "strong", "b", "em", "i", "u", "s", "strike", "del",
  "a", "ul", "ol", "li", "blockquote", "pre", "code",
  "img", "table", "thead", "tbody", "tfoot", "tr", "th", "td",
  "aside",
]);

const discardContentTags = new Set([
  "script", "style", "noscript", "iframe", "object", "embed", "svg", "math",
  "form", "input", "button", "textarea", "select", "option", "video", "audio",
  "source", "track", "canvas", "template", "link", "meta", "base",
]);

type ImportStats = {
  removed: number;
  invalidLinks: number;
  invalidImages: number;
};

type SanitizedHtml = {
  html: string;
  stats: ImportStats;
};

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeImportedLink(value: string) {
  const href = value.trim();
  if (!href || /[\u0000-\u0020\u007f\\]/.test(href)) return null;
  if (href.startsWith("#")) return href.length > 1 ? href : null;
  if (href.startsWith("/") && !href.startsWith("//")) return href;

  const normalized = /^(?:www\.)?[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*\.[a-z]{2,}(?::\d{1,5})?(?:[/?#][^\s]*)?$/i.test(href)
    ? "https://" + href
    : href;

  try {
    const url = new URL(normalized);
    if (url.protocol === "https:" || url.protocol === "http:") {
      return url.hostname && !url.username && !url.password ? url.toString() : null;
    }
    if (url.protocol === "mailto:" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(url.pathname)) return url.toString();
    if (url.protocol === "tel:" && /^\+?[0-9().\-]{5,}$/.test(url.pathname)) return url.toString();
    return null;
  } catch {
    return null;
  }
}

function safeImportedImage(value: string) {
  const src = value.trim();
  if (!src || /[\u0000-\u0020\u007f\\]/.test(src) || src.startsWith("//")) return null;
  try {
    const url = new URL(src);
    return url.protocol === "https:" && url.hostname && !url.username && !url.password
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}

function safeTextAlign(element: Element) {
  const style = element.getAttribute("style") ?? "";
  const match = style.match(/(?:^|;)\s*text-align\s*:\s*(left|center|right|justify)\s*(?:;|$)/i);
  return match?.[1]?.toLowerCase() ?? null;
}

function safeLanguageClass(element: Element) {
  const className = element.getAttribute("class") ?? "";
  return className.split(/\s+/).find((value) =>
    /^(?:language|lang)-[a-z0-9_+-]{1,30}$/i.test(value),
  ) ?? null;
}

function sanitizeHtml(source: string): SanitizedHtml {
  const parsed = new DOMParser().parseFromString(source, "text/html");
  const stats: ImportStats = { removed: 0, invalidLinks: 0, invalidImages: 0 };

  const serialize = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) return escapeHtml(node.nodeValue ?? "");
    if (!(node instanceof Element)) return "";

    const tag = node.tagName.toLowerCase();
    if (discardContentTags.has(tag)) {
      stats.removed += 1;
      return "";
    }

    const children = () => Array.from(node.childNodes).map(serialize).join("");
    if (!allowedTags.has(tag)) {
      stats.removed += 1;
      return children();
    }

    if (tag === "img") {
      const src = safeImportedImage(node.getAttribute("src") ?? "");
      if (!src) {
        stats.invalidImages += 1;
        return "";
      }
      const alt = node.getAttribute("alt") ?? "";
      const title = node.getAttribute("title");
      return `<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}"${title ? ` title="${escapeHtml(title)}"` : ""}>`;
    }

    if (tag === "a") {
      const href = safeImportedLink(node.getAttribute("href") ?? "");
      if (!href) {
        stats.invalidLinks += 1;
        return children();
      }
      return `<a href="${escapeHtml(href)}">${children()}</a>`;
    }

    if (tag === "aside") {
      if (!node.hasAttribute("data-blog-callout")) {
        stats.removed += 1;
        return children();
      }

      const variant = node.getAttribute("data-variant") ?? "info";
      const safeVariant = ["info", "tip", "success", "warning", "danger"].includes(variant)
        ? variant
        : "info";
      const title = (node.getAttribute("data-title") ?? "").slice(0, 100);
      const titleMarkup = title
        ? `<strong class="blog-editor-callout-title" contenteditable="false">${escapeHtml(title)}</strong>`
        : "";
      return `<aside data-blog-callout="" data-variant="${safeVariant}" data-title="${escapeHtml(title)}">${titleMarkup}<div class="blog-editor-callout-content">${children()}</div></aside>`;
    }

    const attributes: string[] = [];

    if ((tag === "p" || /^h[1-4]$/.test(tag)) && safeTextAlign(node)) {
      attributes.push(`style="text-align:${safeTextAlign(node)}"`);
    }

    if ((tag === "pre" || tag === "code") && safeLanguageClass(node)) {
      attributes.push(`class="${safeLanguageClass(node)}"`);
    }

    if (tag === "ol") {
      const start = Number(node.getAttribute("start"));
      if (Number.isInteger(start) && start >= 1 && start <= 10000) {
        attributes.push(`start="${start}"`);
      }
    }

    if (tag === "td" || tag === "th") {
      for (const name of ["colspan", "rowspan"]) {
        const value = Number(node.getAttribute(name));
        if (Number.isInteger(value) && value >= 1 && value <= 20) {
          attributes.push(`${name}="${value}"`);
        }
      }
    }

    const serializedAttributes = attributes.length ? " " + attributes.join(" ") : "";
    if (tag === "br" || tag === "hr") return `<${tag}${serializedAttributes}>`;
    return `<${tag}${serializedAttributes}>${children()}</${tag}>`;
  };

  const html = Array.from(parsed.body.childNodes).map(serialize).join("").trim();
  if (!html) {
    throw new Error("Tidak ada konten HTML yang dapat diimpor. Periksa kembali file atau kode HTML.");
  }

  return { html, stats };
}

function previewDocument(html: string) {
  const styles = `
    :root{color-scheme:light;font-family:Arial,sans-serif;color:#20242c;background:#fff}
    body{max-width:760px;margin:0 auto;padding:28px 24px;font-size:14px;line-height:1.8}
    img{display:block;max-width:100%;height:auto;border-radius:10px}
    h1,h2,h3,h4{line-height:1.25;margin:1.5em 0 .6em}
    p,ul,ol,blockquote,pre,table{margin:0 0 1.15em}
    a{color:#356fe5}
    blockquote{padding:12px 18px;border-left:3px solid #356fe5;background:#f4f7fc}
    pre{overflow:auto;padding:15px;border-radius:9px;background:#171a21;color:#f4f6fa}
    code{font-family:ui-monospace,monospace}
    table{width:100%;border-collapse:collapse}
    td,th{padding:8px;border:1px solid #dfe3ea;text-align:left}
    th{background:#f4f6f8}
    aside[data-blog-callout]{padding:14px;border-left:3px solid #356fe5;background:#f4f7fc}
  `;
  const csp = "default-src 'none'; img-src https:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'";
  return `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${styles}</style></head><body>${html}</body></html>`;
}

export function BlogHtmlImporter({
  editor,
  onApplied,
}: {
  editor: Editor;
  onApplied: () => void;
}) {
  const id = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const [source, setSource] = useState("");
  const [fileName, setFileName] = useState("");
  const [preview, setPreview] = useState<SanitizedHtml | null>(null);
  const [error, setError] = useState("");
  const [showPreview, setShowPreview] = useState(false);

  function updateSource(value: string) {
    setSource(value);
    setPreview(null);
    setShowPreview(false);
    setError("");
  }

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!/\.html?$/i.test(file.name)) {
      setError("Pilih file dengan ekstensi .html atau .htm.");
      return;
    }
    if (file.size > MAX_HTML_BYTES) {
      setError("Ukuran file melebihi batas 1,5 MB.");
      return;
    }

    try {
      const text = await file.text();
      updateSource(text);
      setFileName(file.name);
      setError("");
    } catch {
      setError("File HTML tidak dapat dibaca oleh browser.");
    }
  }

  function createPreview() {
    setError("");
    if (new Blob([source]).size > MAX_HTML_BYTES) {
      setPreview(null);
      setShowPreview(false);
      setError("Kode HTML melebihi batas 1,5 MB.");
      return;
    }
    try {
      setPreview(sanitizeHtml(source));
      setShowPreview(true);
    } catch (err) {
      setPreview(null);
      setShowPreview(false);
      setError(err instanceof Error ? err.message : "HTML tidak dapat diproses.");
    }
  }

  function applyToEditor() {
    if (!preview) return;
    if (!editor.isEmpty && !window.confirm(
      "Konten editor saat ini akan diganti seluruhnya dengan hasil impor HTML. Lanjutkan?",
    )) return;

    editor.chain().focus().setContent(preview.html, { emitUpdate: true }).run();
    onApplied();
  }

  const previewStats = preview
    ? [
        preview.stats.removed ? `${preview.stats.removed} elemen atau wrapper dibersihkan` : "",
        preview.stats.invalidLinks ? `${preview.stats.invalidLinks} tautan tidak aman dihapus` : "",
        preview.stats.invalidImages ? `${preview.stats.invalidImages} gambar tanpa URL HTTPS valid dilewati` : "",
      ].filter(Boolean)
    : [];

  return (
    <section className="blog-html-import" aria-labelledby={`${id}-title`}>
      <header className="blog-html-import-heading">
        <div>
          <span>HTML SOURCE</span>
          <h3 id={`${id}-title`}>Impor konten HTML</h3>
          <p>Tempel kode HTML atau unggah file .html/.htm. Hasilnya akan dikonversi ke editor visual.</p>
        </div>
        <label className="blog-html-file-button" htmlFor={`${id}-file`}>
          <span aria-hidden="true">↑</span> Pilih file HTML
        </label>
        <input
          ref={fileRef}
          id={`${id}-file`}
          type="file"
          accept=".html,.htm,text/html"
          hidden
          onChange={handleFile}
        />
      </header>

      {fileName ? <p className="blog-html-file-name">File dipilih: <strong>{fileName}</strong></p> : null}

      <label className="blog-html-source-label" htmlFor={`${id}-source`}>
        Kode HTML
      </label>
      <textarea
        id={`${id}-source`}
        value={source}
        onChange={(event) => updateSource(event.target.value)}
        placeholder={'<h2>Judul bagian</h2>\n<p>Tulis atau tempel konten HTML di sini...</p>\n<img src="https://..." alt="Deskripsi gambar">'}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
      />

      <div className="blog-html-import-actions">
        <span>Maksimal 1,5 MB · URL gambar harus HTTPS</span>
        <button type="button" onClick={createPreview} disabled={!source.trim()}>
          Tinjau hasil HTML
        </button>
      </div>

      {error ? <p className="blog-html-import-error" role="alert">{error}</p> : null}

      {showPreview && preview ? (
        <div className="blog-html-preview">
          <div className="blog-html-preview-heading">
            <div>
              <strong>Preview hasil konversi</strong>
              <span>Periksa struktur dan gambar sebelum diterapkan.</span>
            </div>
            <button type="button" onClick={() => setShowPreview(false)}>Tutup preview</button>
          </div>
          {previewStats.length ? (
            <ul className="blog-html-import-warnings">
              {previewStats.map((item) => <li key={item}>{item}</li>)}
            </ul>
          ) : (
            <p className="blog-html-import-safe">Struktur dasar lolos pemeriksaan sanitasi.</p>
          )}
          <iframe
            title="Preview konten HTML yang sudah dibersihkan"
            className="blog-html-preview-frame"
            sandbox=""
            referrerPolicy="no-referrer"
            srcDoc={previewDocument(preview.html)}
          />
          <div className="blog-html-preview-actions">
            <button type="button" className="secondary" onClick={() => setShowPreview(false)}>
              Kembali mengedit HTML
            </button>
            <button type="button" onClick={applyToEditor}>
              Terapkan ke Visual Editor
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
