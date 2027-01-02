import type { Metadata } from "next";
import Link from "next/link";
import { BlogArticleCard } from "@/components/blog/blog-article-card";
import { absoluteBlogUrl, getPublishedArticlesPage } from "@/lib/blog/public-data";

export const revalidate = 300;

type SearchParams = { page?: string | string[] };

function pageNumber(value: string | string[] | undefined) {
  const raw = Array.isArray(value) ? value[0] : value;
  return Math.min(Math.max(Number.parseInt(raw ?? "1", 10) || 1, 1), 10000);
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}): Promise<Metadata> {
  const page = pageNumber((await searchParams).page);
  const title = page > 1 ? `Arsip Blog — Halaman ${page}` : "Arsip Blog";
  const canonical = page > 1
    ? absoluteBlogUrl(`/blog/archive?page=${page}`)
    : absoluteBlogUrl("/blog/archive");

  return {
    title,
    description: "Jelajahi seluruh tulisan tentang teknologi, AI, programming, dan produk digital.",
    alternates: { canonical },
  };
}

export default async function BlogArchivePage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const requestedPage = pageNumber((await searchParams).page);
  const result = await getPublishedArticlesPage(requestedPage, 12);

  return (
    <main className="blog-main blog-archive-page">
      <Link className="blog-back" href="/blog">← Kembali ke Blog</Link>
      <section className="blog-archive-intro">
        <span className="blog-eyebrow">PERPUSTAKAAN TULISAN</span>
        <h1>Semua artikel.</h1>
        <p>
          Kumpulan catatan dan eksplorasi seputar teknologi, AI, programming,
          serta proses membangun produk digital.
        </p>
      </section>

      <div className="blog-archive-toolbar">
        <span>{result.totalCount} artikel tersedia</span>
        <span>Halaman {result.page} dari {result.totalPages}</span>
      </div>

      {result.articles.length ? (
        <div className="blog-archive-card-grid">
          {result.articles.map((article) => <BlogArticleCard key={article.id} article={article} />)}
        </div>
      ) : (
        <section className="blog-empty">
          <h2>Belum ada artikel yang diterbitkan.</h2>
          <p>Artikel yang sudah dipublikasikan akan muncul di arsip ini.</p>
        </section>
      )}

      {result.totalPages > 1 ? (
        <nav className="blog-archive-pagination" aria-label="Navigasi halaman arsip">
          {result.page > 1 ? (
            <Link href={result.page === 2 ? "/blog/archive" : `/blog/archive?page=${result.page - 1}`} rel="prev">
              ← Sebelumnya
            </Link>
          ) : <span aria-disabled="true">← Sebelumnya</span>}
          <span>Halaman {result.page} / {result.totalPages}</span>
          {result.page < result.totalPages ? (
            <Link href={`/blog/archive?page=${result.page + 1}`} rel="next">Berikutnya →</Link>
          ) : <span aria-disabled="true">Berikutnya →</span>}
        </nav>
      ) : null}
    </main>
  );
}
