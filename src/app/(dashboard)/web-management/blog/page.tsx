import type { Metadata } from "next";
import Link from "next/link";
import { PageContainer } from "@/components/content/page-container";
import { PageHeader } from "@/components/content/page-header";
import { requirePermission } from "@/lib/auth/authorization";
import { createAdminClient } from "@/lib/supabase/admin";
import "./blog-admin.css";

export const metadata: Metadata = {
  title: "Blog Management | DATACENTER",
  robots: { index: false, follow: false },
};

const PAGE_SIZE = 20;
const STATUSES = ["draft", "published", "scheduled", "archived"] as const;
type ArticleStatus = (typeof STATUSES)[number];

type SearchParams = {
  q?: string | string[];
  status?: string | string[];
  page?: string | string[];
};

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function buildPageUrl(page: number, query: string, status: string) {
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (status !== "all") params.set("status", status);
  if (page > 1) params.set("page", String(page));
  const suffix = params.toString();
  return suffix ? "/web-management/blog?" + suffix : "/web-management/blog";
}

export default async function BlogManagementPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await requirePermission("blog.read");

  const params = await searchParams;
  const query = (firstParam(params.q) ?? "").trim().slice(0, 80).replace(/[%_]/g, "");
  const requestedStatus = firstParam(params.status) ?? "all";
  const status = requestedStatus === "all" || STATUSES.includes(requestedStatus as ArticleStatus)
    ? requestedStatus
    : "all";
  const requestedPage = Math.max(1, Math.min(10000, Number.parseInt(firstParam(params.page) ?? "1", 10) || 1));

  const admin = createAdminClient();
  const { data: site, error: siteError } = await admin
    .from("managed_websites")
    .select("id")
    .eq("site_key", "personal-portfolio")
    .single();

  if (siteError || !site) throw new Error("Website portfolio tidak ditemukan.");

  const siteId = site.id;
  const loadPage = (pageNumber: number) => {
    let builder = admin
      .from("blog_articles")
      .select("id,title,slug,status,featured,published_at,scheduled_at,updated_at,reading_minutes", { count: "exact" })
      .eq("website_id", siteId);

    if (query) builder = builder.ilike("title", "%" + query + "%");
    if (status !== "all") builder = builder.eq("status", status);

    return builder.order("updated_at", { ascending: false }).range(
      (pageNumber - 1) * PAGE_SIZE,
      pageNumber * PAGE_SIZE - 1,
    );
  };

  const [
    initialArticleResult,
    publishedResult,
    draftResult,
    scheduledResult,
    categoryResult,
    tagResult,
  ] = await Promise.all([
    loadPage(requestedPage),
    admin.from("blog_articles").select("id", { count: "exact", head: true }).eq("website_id", siteId).eq("status", "published"),
    admin.from("blog_articles").select("id", { count: "exact", head: true }).eq("website_id", siteId).eq("status", "draft"),
    admin.from("blog_articles").select("id", { count: "exact", head: true }).eq("website_id", siteId).eq("status", "scheduled"),
    admin.from("blog_categories").select("id", { count: "exact", head: true }).eq("website_id", siteId),
    admin.from("blog_tags").select("id", { count: "exact", head: true }).eq("website_id", siteId),
  ]);

  if (initialArticleResult.error) throw new Error("Daftar artikel tidak dapat dimuat.");

  const totalCount = initialArticleResult.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const page = Math.min(requestedPage, totalPages);
  let articles = initialArticleResult.data ?? [];

  if (page !== requestedPage) {
    const correctedArticleResult = await loadPage(page);
    if (correctedArticleResult.error) throw new Error("Daftar artikel tidak dapat dimuat.");
    articles = correctedArticleResult.data ?? [];
  }
  const firstItem = totalCount === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const lastItem = Math.min(page * PAGE_SIZE, totalCount);

  return (
    <PageContainer className="blog-admin-page">
      <PageHeader
        eyebrow="WEB MANAGEMENT"
        title="Blog"
        description="Kelola artikel, kategori, tag, dan kualitas SEO blog publik."
        actions={
          <div className="blog-admin-header-actions">
            <Link className="ui-button ui-button-outline ui-button-md" href="/web-management/blog/categories">Kategori</Link>
            <Link className="ui-button ui-button-outline ui-button-md" href="/web-management/blog/tags">Tag</Link>
            <Link className="ui-button ui-button-outline ui-button-md" href="/web-management/portfolio/media">Media Library</Link>
            <Link className="ui-button ui-button-primary ui-button-md" href="/web-management/blog/new">＋ Artikel baru</Link>
          </div>
        }
      />

      <div className="blog-admin-stats">
        <article><span>Artikel ditemukan</span><strong>{totalCount}</strong></article>
        <article><span>Published</span><strong>{publishedResult.count ?? 0}</strong></article>
        <article><span>Draft</span><strong>{draftResult.count ?? 0}</strong></article>
        <article><span>Terjadwal</span><strong>{scheduledResult.count ?? 0}</strong></article>
        <article><span>Kategori</span><strong>{categoryResult.count ?? 0}</strong></article>
        <article><span>Tag</span><strong>{tagResult.count ?? 0}</strong></article>
      </div>

      <section className="blog-admin-panel">
        <header>
          <div>
            <h2>Artikel</h2>
            <p>Temukan dan kelola artikel berdasarkan judul maupun status publikasi.</p>
          </div>
          <Link href="/blog" target="_blank">Lihat blog ↗</Link>
        </header>

        <form action="/web-management/blog" method="get" className="blog-admin-filters">
          <label>
            <span>Cari judul artikel</span>
            <input name="q" type="search" maxLength={80} defaultValue={query} placeholder="Contoh: membangun aplikasi AI" />
          </label>
          <label>
            <span>Status publikasi</span>
            <select name="status" defaultValue={status}>
              <option value="all">Semua status</option>
              <option value="draft">Draft</option>
              <option value="published">Published</option>
              <option value="scheduled">Scheduled</option>
              <option value="archived">Archived</option>
            </select>
          </label>
          <button type="submit" className="blog-admin-filter-submit">Terapkan filter</button>
          {query || status !== "all" ? <Link className="blog-admin-filter-reset" href="/web-management/blog">Reset</Link> : null}
        </form>

        <div className="blog-admin-results-bar">
          <span>
            Menampilkan <strong>{firstItem}–{lastItem}</strong> dari <strong>{totalCount}</strong> artikel
          </span>
          {query ? <span className="blog-admin-filter-chip">Judul: “{query}”</span> : null}
          {status !== "all" ? <span className="blog-admin-filter-chip">Status: {status}</span> : null}
        </div>

        <div className="blog-admin-table-wrap">
          <table>
            <thead>
              <tr>
                <th>Judul</th>
                <th>Status</th>
                <th>Waktu baca</th>
                <th>Jadwal</th>
                <th>Terakhir diubah</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {articles.map((article) => (
                <tr key={article.id}>
                  <td>
                    <strong>{article.title}</strong>
                    {article.featured ? <span className="blog-featured-badge">Artikel pilihan</span> : null}
                    <small>/blog/{article.slug}</small>
                  </td>
                  <td><span className={"blog-admin-status status-" + article.status}>{article.status}</span></td>
                  <td>{article.reading_minutes} menit</td>
                  <td>{article.scheduled_at ? new Date(article.scheduled_at).toLocaleString("id-ID") : "—"}</td>
                  <td>{new Date(article.updated_at).toLocaleDateString("id-ID")}</td>
                  <td><Link href={"/web-management/blog/" + article.id}>Edit</Link></td>
                </tr>
              ))}
            </tbody>
          </table>

          {!articles.length ? (
            <div className="blog-admin-empty">
              <strong>{query || status !== "all" ? "Tidak ada artikel yang cocok" : "Belum ada artikel"}</strong>
              <p>
                {query || status !== "all"
                  ? "Coba ubah kata kunci atau status filter."
                  : "Mulai dengan membuat artikel pertama."}
              </p>
              {query || status !== "all" ? (
                <Link href="/web-management/blog">Hapus filter</Link>
              ) : (
                <Link href="/web-management/blog/new">Buat artikel</Link>
              )}
            </div>
          ) : null}
        </div>

        {totalCount > PAGE_SIZE ? (
          <nav className="blog-admin-pagination" aria-label="Navigasi halaman artikel">
            <span>Halaman {page} dari {totalPages}</span>
            <div>
              {page > 1 ? (
                <Link href={buildPageUrl(page - 1, query, status)} rel="prev">← Sebelumnya</Link>
              ) : <span className="is-disabled">← Sebelumnya</span>}
              {page < totalPages ? (
                <Link href={buildPageUrl(page + 1, query, status)} rel="next">Berikutnya →</Link>
              ) : <span className="is-disabled">Berikutnya →</span>}
            </div>
          </nav>
        ) : null}
      </section>

      <section className="blog-admin-seo-note">
        <div>
          <span>SEO OVERVIEW</span>
          <h2>Fondasi SEO teknis disiapkan.</h2>
          <p>
            Sitemap dinamis, metadata artikel, canonical URL, JSON-LD, dan robots policy dibangun dari data publik.
            Integrasi Google Search Console belum tersambung, sehingga klik, impresi, CTR, dan posisi pencarian
            tidak ditampilkan sebagai angka palsu.
          </p>
        </div>
        <Link href="/sitemap.xml" target="_blank">Buka sitemap ↗</Link>
      </section>
    </PageContainer>
  );
}
