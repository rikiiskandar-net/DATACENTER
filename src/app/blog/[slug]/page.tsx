import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { BlogContent, getBlogHeadings } from "@/lib/blog/content-renderer";
import { BlogImageLightbox } from "@/components/blog/blog-image-lightbox";
import { BlogReadingTools } from "@/components/blog/blog-reading-tools";
import { BlogTableOfContents } from "@/components/blog/blog-table-of-contents";
import {
  articleMetadata,
  getAdjacentPublishedArticles,
  getPublishedArticleBySlug,
  getPublishedArticles,
  isOptimizableBlogImage,
} from "@/lib/blog/public-data";

export const revalidate = 300;
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const article = await getPublishedArticleBySlug(slug);
  if (!article) {
    return { title: "Artikel tidak ditemukan", robots: { index: false, follow: false } };
  }

  const meta = articleMetadata(article);
  return {
    title: meta.title,
    description: meta.description,
    alternates: { canonical: meta.canonical },
    openGraph: {
      type: "article",
      url: meta.canonical,
      title: meta.title,
      description: meta.description,
      images: meta.image ? [meta.image] : [],
      publishedTime: article.published_at ?? undefined,
      modifiedTime: article.updated_at,
      authors: [article.author_name],
    },
    twitter: {
      card: meta.image ? "summary_large_image" : "summary",
      title: meta.title,
      description: meta.description,
      images: meta.image ? [meta.image] : [],
    },
  };
}

function dateLabel(value: string | null) {
  return value
    ? new Intl.DateTimeFormat("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(new Date(value))
    : "";
}

export default async function BlogArticlePage({ params }: Props) {
  const { slug } = await params;
  const article = await getPublishedArticleBySlug(slug);

  if (!article) notFound();

  const [candidates, adjacent] = await Promise.all([
    getPublishedArticles(24),
    getAdjacentPublishedArticles(article.id, article.published_at),
  ]);

  const categoryIds = new Set(article.categories.map((category) => category.id));
  const tagIds = new Set(article.tags.map((tag) => tag.id));
  const related = candidates
    .filter((item) => item.id !== article.id)
    .map((item) => {
      const categoryMatches = item.categories.filter((category) => categoryIds.has(category.id)).length;
      const tagMatches = item.tags.filter((tag) => tagIds.has(tag.id)).length;
      return { item, score: categoryMatches * 3 + tagMatches * 2 };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => {
      if (a.score !== b.score) return b.score - a.score;
      return new Date(b.item.published_at ?? 0).getTime() -
        new Date(a.item.published_at ?? 0).getTime();
    })
    .slice(0, 3)
    .map(({ item }) => item);

  const canonical = articleMetadata(article).canonical;
  const headings = getBlogHeadings(article.content);
  const schema = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    mainEntityOfPage: { "@type": "WebPage", "@id": canonical },
    headline: article.title,
    description: articleMetadata(article).description,
    image: article.featured_image_url ? [article.featured_image_url] : undefined,
    datePublished: article.published_at,
    dateModified: article.updated_at,
    author: {
      "@type": "Person",
      name: article.author_name,
      url: article.author_url ?? "https://rikiiskandar.my.id",
    },
    publisher: {
      "@type": "Person",
      name: "Riki Iskandar",
      url: "https://rikiiskandar.my.id",
    },
    articleSection: article.categories.map((category) => category.name),
    keywords: article.tags.map((tag) => tag.name),
  };
  const breadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Beranda", item: "https://rikiiskandar.my.id" },
      { "@type": "ListItem", position: 2, name: "Blog", item: "https://rikiiskandar.my.id/blog" },
      { "@type": "ListItem", position: 3, name: article.title, item: canonical },
    ],
  };
  const authorInitials = article.author_name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
  const updatedAfterPublish = article.published_at
    ? new Date(article.updated_at).getTime() - new Date(article.published_at).getTime() > 60_000
    : false;

  return (
    <main className="blog-main blog-article-main">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify([schema, breadcrumb]).replace(/</g, "\\u003c"),
        }}
      />

      <nav className="blog-breadcrumb" aria-label="Breadcrumb">
        <Link href="/">Beranda</Link>
        <span aria-hidden="true">/</span>
        <Link href="/blog">Blog</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{article.title}</span>
      </nav>

      <article>
        <header className="blog-article-header">
          <p className="blog-article-kicker">
            <span>CATATAN & EKSPLORASI</span>
            <i aria-hidden="true" />
            <span>ARTIKEL</span>
          </p>
          <div className="blog-article-categories">
            {article.categories.map((category) => (
              <Link key={category.id} href={`/blog/category/${category.slug}`}>
                {category.name}
              </Link>
            ))}
          </div>
          <h1>{article.title}</h1>
          {article.excerpt ? <p className="blog-article-excerpt">{article.excerpt}</p> : null}
          <div className="blog-byline">
            <span className="blog-author-avatar" aria-hidden="true">{authorInitials || "R"}</span>
            <strong className="blog-author-name">{article.author_name}</strong>
            <span className="blog-byline-divider" aria-hidden="true" />
            <time dateTime={article.published_at ?? undefined}>{dateLabel(article.published_at)}</time>
            <span className="blog-byline-divider" aria-hidden="true" />
            <span>{Math.max(1, article.reading_minutes)} menit baca</span>
            {updatedAfterPublish ? (
              <>
                <span className="blog-byline-divider" aria-hidden="true" />
                <span className="blog-updated-date">Diperbarui {dateLabel(article.updated_at)}</span>
              </>
            ) : null}
          </div>
        </header>

        <BlogReadingTools title={article.title} />

        {article.featured_image_url ? (
          <figure className="blog-hero-image">
            <BlogImageLightbox
              src={article.featured_image_url}
              alt={article.featured_image_alt}
              fill
              priority
              sizes="(max-width: 900px) 100vw, 1100px"
              unoptimized={!isOptimizableBlogImage(article.featured_image_url)}
            />
          </figure>
        ) : null}

        <div className="blog-reading-layout">
          {headings.length > 1 ? <BlogTableOfContents headings={headings} /> : null}
          <div className="blog-article-body">
            <BlogContent content={article.content} />
          </div>
        </div>
      </article>

      {article.tags.length > 0 ? (
        <div className="blog-tags" aria-label="Tag artikel">
          {article.tags.map((tag) => (
            <Link key={tag.id} href={`/blog/tag/${tag.slug}`}>#{tag.name}</Link>
          ))}
        </div>
      ) : null}

      {adjacent.previous || adjacent.next ? (
        <nav className="blog-article-pagination" aria-label="Navigasi antarartikel">
          {adjacent.previous ? (
            <Link className="blog-article-pagination-card blog-article-pagination-prev" href={`/blog/${adjacent.previous.slug}`}>
              <span>← ARTIKEL SEBELUMNYA</span>
              <strong>{adjacent.previous.title}</strong>
              <small>{Math.max(1, adjacent.previous.reading_minutes)} menit baca</small>
            </Link>
          ) : <span className="blog-article-pagination-empty" />}
          {adjacent.next ? (
            <Link className="blog-article-pagination-card blog-article-pagination-next" href={`/blog/${adjacent.next.slug}`}>
              <span>ARTIKEL BERIKUTNYA →</span>
              <strong>{adjacent.next.title}</strong>
              <small>{Math.max(1, adjacent.next.reading_minutes)} menit baca</small>
            </Link>
          ) : <span className="blog-article-pagination-empty" />}
        </nav>
      ) : null}

      {related.length > 0 ? (
        <section className="blog-related" aria-labelledby="blog-related-title">
          <div className="blog-section-heading">
            <div>
              <span className="blog-section-kicker">LANJUTKAN MEMBACA</span>
              <h2 id="blog-related-title">Topik yang masih berhubungan</h2>
            </div>
            <Link className="blog-view-all" href="/blog/archive">Semua artikel <span aria-hidden="true">↗</span></Link>
          </div>
          <div className="blog-article-grid">
            {related.map((item) => (
              <Link className="blog-related-card" key={item.id} href={`/blog/${item.slug}`}>
                <small>{item.categories[0]?.name ?? "Artikel terkait"}</small>
                <strong>{item.title}</strong>
                <span>{Math.max(1, item.reading_minutes)} menit baca <i aria-hidden="true">↗</i></span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <div className="blog-article-back">
        <Link href="/blog">← Kembali ke halaman Blog</Link>
      </div>
    </main>
  );
}
