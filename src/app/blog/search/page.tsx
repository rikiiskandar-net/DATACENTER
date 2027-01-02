import type { Metadata } from "next";
import Link from "next/link";
import { BlogArticleCard } from "@/components/blog/blog-article-card";
import { BlogPagination } from "@/components/blog/blog-pagination";
import { searchPublishedArticles } from "@/lib/blog/public-data";

export const metadata: Metadata = {
  title: "Cari artikel — Blog Riki Iskandar",
  robots: { index: false, follow: true },
};
export const revalidate = 60;

function pageNumber(value?: string) {
  return Math.min(Math.max(Number.parseInt(value ?? "1", 10) || 1, 1), 10000);
}

export default async function BlogSearchPage({ searchParams }: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const { q = "", page: rawPage } = await searchParams;
  const query = q.trim().slice(0, 80);
  const result = await searchPublishedArticles(query, pageNumber(rawPage), 12);

  return (
    <main className="blog-main blog-archive">
      <Link className="blog-back" href="/blog">← Kembali ke Blog</Link>
      <span className="blog-eyebrow">PENCARIAN BLOG</span>
      <h1>Temukan tulisan.</h1>
      <form action="/blog/search" className="blog-search-large" role="search">
        <label className="sr-only" htmlFor="blog-search-query">Kata kunci pencarian</label>
        <input id="blog-search-query" name="q" type="search" defaultValue={query}
          maxLength={80} placeholder="Cari topik, teknologi, atau ide…" />
        <button type="submit">Cari artikel</button>
      </form>
      {query ? (
        <>
          <div className="blog-archive-toolbar" role="status" aria-live="polite">
            <span>{result.totalCount} hasil untuk “{query}”</span>
            <span>Halaman {result.page} dari {result.totalPages}</span>
          </div>
          {result.articles.length ? (
            <div className="blog-article-results">
              {result.articles.map((article) => <BlogArticleCard key={article.id} article={article} variant="compact" />)}
            </div>
          ) : (
            <section className="blog-empty">
              <h2>Belum ada hasil yang cocok.</h2>
              <p>Coba kata kunci yang lebih singkat atau gunakan istilah lain.</p>
            </section>
          )}
          <BlogPagination basePath="/blog/search" page={result.page}
            totalPages={result.totalPages} query={{ q: query }} />
        </>
      ) : (
        <section className="blog-empty">
          <h2>Apa yang ingin kamu pelajari?</h2>
          <p>Masukkan kata kunci untuk mencari artikel tentang teknologi, AI, programming, dan produk digital.</p>
        </section>
      )}
    </main>
  );
}
