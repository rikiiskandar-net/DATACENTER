"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  deleteBlogCategory,
  deleteBlogTag,
  saveBlogCategory,
  saveBlogTag,
} from "./actions";

export type BlogTaxonomyItem = {
  id: string;
  name: string;
  slug: string;
  articleCount: number;
  description?: string;
  seo_title?: string | null;
  seo_description?: string | null;
};

type Kind = "categories" | "tags";

export function BlogTaxonomyManager({
  kind,
  initialItems,
}: {
  kind: Kind;
  initialItems: BlogTaxonomyItem[];
}) {
  const router = useRouter();
  const [busy, startTransition] = useTransition();
  const items = initialItems;
  const [selected, setSelected] = useState<BlogTaxonomyItem | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [seoTitle, setSeoTitle] = useState("");
  const [seoDescription, setSeoDescription] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const isCategory = kind === "categories";
  const label = isCategory ? "kategori" : "tag";

  function resetForm() {
    setSelected(null);
    setName("");
    setDescription("");
    setSeoTitle("");
    setSeoDescription("");
    setError("");
    setNotice("");
  }

  function editItem(item: BlogTaxonomyItem) {
    setSelected(item);
    setName(item.name);
    setDescription(item.description ?? "");
    setSeoTitle(item.seo_title ?? "");
    setSeoDescription(item.seo_description ?? "");
    setError("");
    setNotice("");
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    startTransition(async () => {
      try {
        if (isCategory) {
          await saveBlogCategory({
            id: selected?.id,
            name,
            description,
            seoTitle,
            seoDescription,
          });
        } else {
          await saveBlogTag({ id: selected?.id, name });
        }
        setSelected(null);
        setName("");
        setDescription("");
        setSeoTitle("");
        setSeoDescription("");
        setNotice((selected ? "Perubahan " : "") + label + " berhasil disimpan.");
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Data gagal disimpan.");
      }
    });
  }

  function removeItem(item: BlogTaxonomyItem) {
    if (item.articleCount > 0) {
      setError("Lepaskan " + label + " dari semua artikel sebelum menghapusnya.");
      return;
    }
    if (!window.confirm("Hapus " + label + " “" + item.name + "”?")) return;
    setError("");
    setNotice("");
    startTransition(async () => {
      try {
        if (isCategory) await deleteBlogCategory(item.id);
        else await deleteBlogTag(item.id);
        if (selected?.id === item.id) {
          setSelected(null);
          setName("");
          setDescription("");
          setSeoTitle("");
          setSeoDescription("");
        }
        setNotice("Data " + label + " berhasil dihapus.");
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Data gagal dihapus.");
      }
    });
  }

  return (
    <div className="blog-taxonomy-manager">
      {error ? <p className="blog-admin-error" role="alert">{error}</p> : null}
      {notice ? <p className="blog-admin-notice" role="status">{notice}</p> : null}

      <div className="blog-taxonomy-layout">
        <section className="blog-admin-panel blog-taxonomy-list">
          <header>
            <div>
              <h2>Daftar {isCategory ? "kategori" : "tag"}</h2>
              <p>{items.length} {label} terdaftar</p>
            </div>
          </header>
          {items.length ? (
            <div className="blog-taxonomy-items">
              {items.map((item) => (
                <article key={item.id} className={selected?.id === item.id ? "is-selected" : ""}>
                  <div>
                    <strong>{item.name}</strong>
                    <span>/{isCategory ? "blog/category/" : "blog/tag/"}{item.slug}</span>
                    <small>{item.articleCount} artikel terkait</small>
                  </div>
                  <div className="blog-taxonomy-actions">
                    <button type="button" onClick={() => editItem(item)}>Edit</button>
                    <button type="button" className="danger" disabled={busy || item.articleCount > 0}
                      title={item.articleCount > 0 ? "Lepaskan dari artikel terlebih dahulu" : "Hapus " + label}
                      onClick={() => removeItem(item)}>Hapus</button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="blog-admin-empty">
              <strong>Belum ada {label}</strong>
              <p>Buat {label} pertama melalui formulir di samping.</p>
            </div>
          )}
        </section>

        <section className="blog-admin-panel blog-taxonomy-form-panel">
          <header>
            <div>
              <h2>{selected ? "Edit " + label : "Tambah " + label}</h2>
              <p>{selected ? "Perbarui informasi tanpa mengubah URL yang sudah digunakan." : "Nama URL dibuat otomatis dan tetap stabil setelah dibuat."}</p>
            </div>
            {selected ? <button type="button" className="blog-taxonomy-reset" onClick={resetForm}>Batal edit</button> : null}
          </header>
          <form className="blog-taxonomy-form" onSubmit={submit}>
            <label>Nama {label}
              <input required maxLength={isCategory ? 80 : 60} value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder={isCategory ? "Contoh: Artificial Intelligence" : "Contoh: Next.js"}/>
            </label>
            {selected ? (
              <div className="blog-taxonomy-slug">
                <span>Slug URL</span>
                <code>{selected.slug}</code>
                <small>Slug tidak diubah otomatis agar tautan artikel yang sudah ada tetap stabil.</small>
              </div>
            ) : null}
            {isCategory ? (
              <>
                <label>Deskripsi
                  <textarea rows={3} maxLength={300} value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    placeholder="Jelaskan topik kategori secara singkat."/>
                  <small>{description.length}/300</small>
                </label>
                <label>SEO title
                  <input maxLength={70} value={seoTitle} onChange={(event) => setSeoTitle(event.target.value)}
                    placeholder="Judul halaman kategori untuk mesin pencari"/>
                  <small>{seoTitle.length}/70</small>
                </label>
                <label>SEO description
                  <textarea rows={3} maxLength={160} value={seoDescription}
                    onChange={(event) => setSeoDescription(event.target.value)}
                    placeholder="Deskripsi halaman kategori untuk mesin pencari."/>
                  <small>{seoDescription.length}/160</small>
                </label>
              </>
            ) : (
              <p className="blog-taxonomy-hint">Tag membantu mengelompokkan artikel berdasarkan teknologi, topik, dan konsep yang lebih spesifik.</p>
            )}
            <button type="submit" disabled={busy || !name.trim()}>
              {busy ? "Menyimpan…" : selected ? "Simpan perubahan" : "Buat " + label}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
