import type { Metadata } from "next";
import Link from "next/link";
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

export default async function BlogSearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const { q = "", page: rawPage } = await searchParams;
  const result = await searchPublishedArticles(q, pageNumber(rawPage), 12);
  const query = q.trim();

  return (
    <main className="blog-main blog-archive">
      <Link className="blog-back" href="/blog">← Kembali ke Blog</Link>
      <span className="blog-eyebrow">PENCARIAN BLOG</span>
      <h1>Temukan tulisan.</h1>
      <form action="/blog/search" className="blog-search-large" role="search">
        <input
          name="q"
          type="search"
          defaultValue={q}
          maxLength={80}
          placeholder="Cari topik, teknologi, atau ide…"
          aria-label="Kata kunci pencarian"
        />
        <button type="submit">Cari artikel</button>
      </form>

      {query ? (
        <>
          <div className="blog-archive-toolbar">
            <span>{result.totalCount} hasil untuk “{query}”</span>
            <span>Halaman {result.page} dari {result.totalPages}</span>
          </div>
          {result.articles.length ? (
            <div className="blog-archive-list">
              {result.articles.map((article) => (
                <Link key={article.id} href={`/blog/${article.slug}`}>
                  <small>{article.categories[0]?.name ?? "Artikel"}</small>
                  <strong>{article.title}</strong>
                  <span>{article.excerpt}</span>
                </Link>
              ))}
            </div>
          ) : (
            <section className="blog-empty">
              <h2>Belum ada hasil yang cocok.</h2>
              <p>Coba kata kunci yang lebih singkat atau gunakan istilah lain.</p>
            </section>
          )}
          <BlogPagination
            basePath="/blog/search"
            page={result.page}
            totalPages={result.totalPages}
            query={{ q: query }}
          />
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
