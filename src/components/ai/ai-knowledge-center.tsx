"use client";

import { useCallback, useEffect, useState } from "react";

type KnowledgeSource = {
  id: string;
  title: string;
  file_name: string;
  mime_type: string;
  file_size: number;
  status: "uploaded" | "processing" | "ready" | "failed";
  error_code: string | null;
  total_chunks: number;
  total_pages: number | null;
  created_at: string;
};

export function AIKnowledgeCenter({ locale }: { locale: string }) {
  const isId = locale.toLowerCase().startsWith("id");
  const [sources, setSources] = useState<KnowledgeSource[]>([]);
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const copy = {
    title: isId ? "Knowledge Base" : "Knowledge Base",
    description: isId ? "Unggah PDF, TXT, atau Markdown agar AI dapat mencari informasi dari dokumen privatmu." : "Upload PDF, TXT, or Markdown files so AI can retrieve information from your private documents.",
    file: isId ? "Pilih dokumen" : "Choose a document",
    titleLabel: isId ? "Nama dokumen (opsional)" : "Document title (optional)",
    upload: isId ? "Unggah & indeks" : "Upload & index",
    loading: isId ? "Memuat dokumen…" : "Loading documents…",
    empty: isId ? "Belum ada dokumen pengetahuan." : "No knowledge documents yet.",
    ready: isId ? "Siap digunakan" : "Ready",
    processing: isId ? "Memproses" : "Processing",
    failed: isId ? "Gagal diproses" : "Processing failed",
    chunks: isId ? "potongan teks" : "text chunks",
    delete: isId ? "Hapus" : "Delete",
    private: isId ? "Dokumen bersifat privat dan hanya dapat diakses oleh akun pemilik." : "Documents are private and only accessible to their owner.",
    failedUpload: isId ? "Dokumen gagal diunggah atau diindeks." : "The document could not be uploaded or indexed.",
    choose: isId ? "Pilih file terlebih dahulu." : "Choose a file first.",
  };

  const load = useCallback(async () => {
    const response = await fetch("/api/ai/knowledge", { cache: "no-store" });
    if (!response.ok) throw new Error("load");
    const payload = await response.json();
    setSources(payload.sources ?? []);
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/ai/knowledge", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("load");
        const payload = await response.json();
        if (active) setSources(payload.sources ?? []);
      })
      .catch(() => { if (active) setError(copy.failedUpload); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [copy.failedUpload]);

  async function upload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file || busy) { setError(copy.choose); return; }
    setBusy(true);
    setError("");
    try {
      const form = new FormData();
      form.set("file", file);
      form.set("title", title);
      const response = await fetch("/api/ai/knowledge", { method: "POST", body: form });
      const payload = await response.json();
      if (!response.ok || !payload.source) throw new Error(payload.error ?? "upload");
      setSources((current) => [payload.source as KnowledgeSource, ...current]);
      setTitle("");
      setFile(null);
      const input = document.getElementById("ai-knowledge-file") as HTMLInputElement | null;
      if (input) input.value = "";
    } catch {
      setError(copy.failedUpload);
      await load().catch(() => undefined);
    } finally { setBusy(false); }
  }

  async function remove(id: string) {
    if (!window.confirm(isId ? "Hapus dokumen dan indeksnya?" : "Delete this document and its index?")) return;
    setError("");
    try {
      const response = await fetch("/api/ai/knowledge", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (!response.ok) throw new Error("delete");
      setSources((current) => current.filter((source) => source.id !== id));
    } catch {
      setError(copy.failedUpload);
    }
  }

  function statusLabel(status: KnowledgeSource["status"]) {
    if (status === "ready") return copy.ready;
    if (status === "processing" || status === "uploaded") return copy.processing;
    return copy.failed;
  }

  return (
    <section className="ai-memory-center ai-knowledge-center">
      <div className="ai-action-intro">
        <div className="ai-welcome-mark">⌘</div>
        <div>
          <span className="ai-eyebrow">RETRIEVAL AUGMENTED GENERATION</span>
          <h2>{copy.title}</h2>
          <p>{copy.description}</p>
        </div>
      </div>
      <form className="ai-action-form" onSubmit={(event) => void upload(event)}>
        <label htmlFor="ai-knowledge-title">{copy.titleLabel}</label>
        <input id="ai-knowledge-title" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={160} />
        <label htmlFor="ai-knowledge-file">{copy.file}</label>
        <input id="ai-knowledge-file" type="file" accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
        <div className="ai-action-form-footer">
          <span>{file ? file.name : copy.private}</span>
          <button type="submit" className="ai-primary-button" disabled={busy || !file}>{busy ? "…" : copy.upload}</button>
        </div>
      </form>
      {error && <p className="ai-inline-error" role="alert">{error}</p>}
      <div className="ai-memory-list">
        {loading ? <p>{copy.loading}</p> : sources.length === 0 ? <p>{copy.empty}</p> :
          sources.map((source) => (
            <article className="ai-memory-item" key={source.id}>
              <div className="ai-memory-item-heading">
                <span>{statusLabel(source.status)}</span>
                <small>{source.mime_type.replace("application/", "").replace("text/", "").toUpperCase()}</small>
              </div>
              <strong>{source.title}</strong>
              <p>{source.file_name} · {source.total_chunks} {copy.chunks}</p>
              {source.error_code && <small>{source.error_code}</small>}
              <div className="ai-memory-item-actions">
                <button type="button" className="ai-text-button" onClick={() => void remove(source.id)}>{copy.delete}</button>
              </div>
            </article>
          ))}
      </div>
    </section>
  );
}
