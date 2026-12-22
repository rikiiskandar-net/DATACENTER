"use client";

import { useCallback, useEffect, useState } from "react";

type Memory = {
  id: string; category: string; memory_key: string; content: string;
  confidence: number; importance: number; status: string; source_type: string;
  updated_at: string;
};

const CATEGORIES = ["profile","preference","fact","project","decision","procedure"];

export function AIMemoryCenter({ locale }: { locale: string }) {
  const isId = locale.toLowerCase().startsWith("id");
  const [memories, setMemories] = useState<Memory[]>([]);
  const [autoCapture, setAutoCapture] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [category, setCategory] = useState("profile");
  const [key, setKey] = useState("");
  const [content, setContent] = useState("");

  const copy = {
    title: isId ? "Ingatan AI" : "AI Memory",
    description: isId ? "Informasi penting yang dapat digunakan AI pada percakapan berikutnya." : "Important information the assistant can use in future conversations.",
    automatic: isId ? "Simpan ingatan otomatis" : "Automatic memory capture",
    automaticHelp: isId ? "AI akan mengusulkan dan menyimpan fakta jangka panjang yang relevan. Informasi sensitif dikecualikan." : "AI captures relevant durable facts. Sensitive information is excluded.",
    add: isId ? "Tambah ingatan" : "Add memory",
    category: isId ? "Kategori" : "Category",
    key: isId ? "Nama ingatan" : "Memory label",
    content: isId ? "Informasi" : "Information",
    save: isId ? "Simpan" : "Save",
    cancel: isId ? "Batal" : "Cancel",
    empty: isId ? "Belum ada ingatan. AI akan mulai mengingat informasi penting dari percakapan berikutnya." : "No memories yet. The assistant will start capturing useful information from future conversations.",
    source: isId ? "Sumber" : "Source",
    auto: isId ? "Otomatis" : "Automatic",
    manual: isId ? "Disimpan oleh kamu" : "Saved by you",
    edit: isId ? "Edit" : "Edit",
    remove: isId ? "Hapus" : "Delete",
    loadError: isId ? "Ingatan gagal dimuat." : "Could not load memories.",
    saveError: isId ? "Ingatan gagal disimpan." : "Could not save memory.",
    deleteError: isId ? "Ingatan gagal dihapus." : "Could not delete memory.",
    saved: isId ? "Ingatan tersimpan." : "Memory saved.",
  };

  const load = useCallback(async () => {
    const response = await fetch("/api/ai/memories", { cache: "no-store" });
    if (!response.ok) throw new Error("load");
    const data = await response.json();
    setMemories(data.memories ?? []);
    setAutoCapture(data.autoCaptureEnabled !== false);
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/ai/memories", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("load");
        const data = await response.json();
        if (active) {
          setMemories(data.memories ?? []);
          setAutoCapture(data.autoCaptureEnabled !== false);
        }
      })
      .catch(() => { if (active) setError(copy.loadError); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [copy.loadError]);

  async function toggleAutoCapture(value: boolean) {
    const previous = autoCapture;
    setAutoCapture(value);
    setError("");
    try {
      const response = await fetch("/api/ai/memories", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ autoCaptureEnabled: value }),
      });
      if (!response.ok) throw new Error("save");
    } catch {
      setAutoCapture(previous);
      setError(copy.saveError);
    }
  }

  function startEdit(memory: Memory) {
    setEditingId(memory.id);
    setCategory(memory.category);
    setKey(memory.memory_key);
    setContent(memory.content);
    setError("");
  }

  function resetForm() {
    setEditingId(null); setCategory("profile"); setKey(""); setContent("");
  }

  async function saveMemory(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true); setError("");
    try {
      const response = await fetch("/api/ai/memories", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...(editingId ? { id: editingId } : {}), category, key, content }),
      });
      if (!response.ok) throw new Error("save");
      await load(); resetForm();
    } catch { setError(copy.saveError); }
    finally { setSaving(false); }
  }

  async function deleteMemory(id: string) {
    if (!window.confirm(isId ? "Hapus ingatan ini?" : "Delete this memory?")) return;
    setError("");
    try {
      const response = await fetch("/api/ai/memories", {
        method: "DELETE", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (!response.ok) throw new Error("delete");
      setMemories((current) => current.filter((item) => item.id !== id));
      if (editingId === id) resetForm();
    } catch { setError(copy.deleteError); }
  }

  return (
    <section className="ai-memory-center">
      <div className="ai-action-intro">
        <div className="ai-welcome-mark">✧</div>
        <div><span className="ai-eyebrow">LONG-TERM CONTEXT</span><h2>{copy.title}</h2><p>{copy.description}</p></div>
      </div>
      <label className="ai-memory-toggle">
        <span><strong>{copy.automatic}</strong><small>{copy.automaticHelp}</small></span>
        <input type="checkbox" checked={autoCapture} onChange={(event) => void toggleAutoCapture(event.target.checked)} />
      </label>
      <form className="ai-action-form" onSubmit={(event) => void saveMemory(event)}>
        <label htmlFor="ai-memory-category">{copy.category}</label>
        <select id="ai-memory-category" value={category} onChange={(event) => setCategory(event.target.value)}>
          {CATEGORIES.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
        <label htmlFor="ai-memory-key">{copy.key}</label>
        <input id="ai-memory-key" value={key} onChange={(event) => setKey(event.target.value)} maxLength={100} required />
        <label htmlFor="ai-memory-content">{copy.content}</label>
        <textarea id="ai-memory-content" value={content} onChange={(event) => setContent(event.target.value)} maxLength={1200} rows={3} required />
        <div className="ai-action-form-footer">
          <span>{editingId ? (isId ? "Edit ingatan" : "Editing memory") : copy.add}</span>
          <div>
            {editingId && <button type="button" className="ai-text-button" onClick={resetForm}>{copy.cancel}</button>}
            <button type="submit" className="ai-primary-button" disabled={saving || key.trim().length < 2 || content.trim().length < 3}>{saving ? "…" : copy.save}</button>
          </div>
        </div>
      </form>
      {error && <p className="ai-inline-error" role="alert">{error}</p>}
      <div className="ai-memory-list">
        {loading ? <p>{isId ? "Memuat ingatan…" : "Loading memories…"}</p> : memories.length === 0 ? <p>{copy.empty}</p> :
          memories.map((memory) => (
            <article className="ai-memory-item" key={memory.id}>
              <div className="ai-memory-item-heading"><span>{memory.category}</span><small>{memory.source_type === "user_explicit" || memory.source_type === "admin_edit" ? copy.manual : copy.auto}</small></div>
              <strong>{memory.memory_key}</strong>
              <p>{memory.content}</p>
              <div className="ai-memory-item-actions">
                <button type="button" className="ai-text-button" onClick={() => startEdit(memory)}>{copy.edit}</button>
                <button type="button" className="ai-text-button" onClick={() => void deleteMemory(memory.id)}>{copy.remove}</button>
              </div>
            </article>
          ))}
      </div>
    </section>
  );
}
