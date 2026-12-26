import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BlogPagination } from "@/components/blog/blog-pagination";
import { getArticlesByTag } from "@/lib/blog/public-data";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
};

export const revalidate = 300;

function pageNumber(value?: string) {
  return Math.min(Math.max(Number.parseInt(value ?? "1", 10) || 1, 1), 10000);
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const [{ slug }, search] = await Promise.all([params, searchParams]);
  const page = pageNumber(search.page);
  const result = await getArticlesByTag(slug);
  if (!result) {
    return { title: "Tag tidak ditemukan", robots: { index: false, follow: false } };
  }

  return {
    title: page > 1 ? `#${result.tag.name} — Halaman ${page}` : `#${result.tag.name}`,
    description: `Artikel terkait topik ${result.tag.name} di Blog Riki Iskandar.`,
    alternates: { canonical: page > 1 ? `https://rikiiskandar.my.id/blog/tag/${slug}?page=${page}` : `https://rikiiskandar.my.id/blog/tag/${slug}` },
  };
}

export default async function BlogTagPage({ params, searchParams }: Props) {
  const [{ slug }, search] = await Promise.all([params, searchParams]);
  const result = await getArticlesByTag(slug, pageNumber(search.page), 12);
  if (!result) notFound();

  return (
    <main className="blog-main blog-archive">
      <Link className="blog-back" href="/blog">← Semua artikel</Link>
      <span className="blog-eyebrow">TOPIK</span>
      <h1>#{result.tag.name}</h1>

      <div className="blog-archive-toolbar">
        <span>{result.totalCount} artikel</span>
        <span>Halaman {result.page} dari {result.totalPages}</span>
      </div>

      {result.articles.length ? (
        <div className="blog-archive-list">
          {result.articles.map((article) => (
            <Link key={article.id} href={`/blog/${article.slug}`}>
              <small>{article.published_at ? new Date(article.published_at).toLocaleDateString("id-ID") : ""}</small>
              <strong>{article.title}</strong>
              <span>{article.excerpt}</span>
            </Link>
          ))}
        </div>
      ) : (
        <section className="blog-empty">
          <h2>Belum ada artikel dengan topik ini.</h2>
          <p>Artikel terkait akan muncul di sini setelah diterbitkan.</p>
        </section>
      )}

      <BlogPagination basePath={`/blog/tag/${slug}`} page={result.page} totalPages={result.totalPages} />
    </main>
  );
}
