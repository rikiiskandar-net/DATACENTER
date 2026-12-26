import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { getPublishedArticles, isOptimizableBlogImage } from "@/lib/blog/public-data";

export const revalidate = 300;
export const metadata: Metadata = {
  title: "Blog",
  description: "Catatan tentang teknologi, kecerdasan buatan, programming, produk digital, dan proses membangun proyek.",
  alternates: { canonical: "https://rikiiskandar.my.id/blog" },
  openGraph: {
    type: "website",
    url: "https://rikiiskandar.my.id/blog",
    title: "Blog — Riki Iskandar",
    description: "Catatan teknologi, AI, programming, dan produk digital.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Blog — Riki Iskandar",
    description: "Catatan teknologi, AI, programming, dan produk digital.",
  },
};

function dateLabel(value: string | null) {
  return value
    ? new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric" }).format(new Date(value))
    : "";
}

function Card({
  article,
  featured = false,
}: {
  article: Awaited<ReturnType<typeof getPublishedArticles>>[number];
  featured?: boolean;
}) {
  return (
    <article className={featured ? "blog-featured-card" : "blog-article-card"}>
      <Link href={`/blog/${article.slug}`} className="blog-card-link">
        {article.featured_image_url ? (
          <div className="blog-card-image">
            <Image
              src={article.featured_image_url}
              alt={article.featured_image_alt}
              fill
              sizes={featured ? "(max-width: 760px) 100vw, 60vw" : "(max-width: 760px) 100vw, 33vw"}
              unoptimized={!isOptimizableBlogImage(article.featured_image_url)}
              priority={featured}
            />
          </div>
        ) : (
          <div className="blog-card-art" aria-hidden="true"><span>RI.</span></div>
        )}
        <div className="blog-card-copy">
          <div className="blog-card-meta">
            {article.categories[0] ? <span>{article.categories[0].name}</span> : null}
            <time dateTime={article.published_at ?? undefined}>{dateLabel(article.published_at)}</time>
            <small>{article.reading_minutes} menit baca</small>
          </div>
          <h2>{article.title}</h2>
          <p>{article.excerpt}</p>
          <span className="blog-read-more">Baca artikel <span aria-hidden="true">↗</span></span>
        </div>
      </Link>
    </article>
  );
}

export default async function BlogHomePage() {
  const articles = await getPublishedArticles(31);
  const featuredArticle = articles.find((article) => article.featured) ?? articles[0];
  const rest = featuredArticle
    ? articles.filter((article) => article.id !== featuredArticle.id)
    : [];
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Person",
        "@id": "https://rikiiskandar.my.id/#person",
        name: "Riki Iskandar",
        url: "https://rikiiskandar.my.id",
      },
      {
        "@type": "WebSite",
        "@id": "https://rikiiskandar.my.id/#website",
        name: "Riki Iskandar",
        url: "https://rikiiskandar.my.id",
        publisher: { "@id": "https://rikiiskandar.my.id/#person" },
      },
      {
        "@type": "Blog",
        "@id": "https://rikiiskandar.my.id/blog#blog",
        name: "Blog Riki Iskandar",
        url: "https://rikiiskandar.my.id/blog",
        description: "Catatan tentang teknologi, AI, programming, dan produk digital.",
        publisher: { "@id": "https://rikiiskandar.my.id/#person" },
        blogPost: articles.map((article) => ({
          "@type": "BlogPosting",
          headline: article.title,
          url: `https://rikiiskandar.my.id/blog/${article.slug}`,
          datePublished: article.published_at,
        })),
      },
    ],
  };

  return (
    <main className="blog-main">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />

      <section className="blog-intro">
        <span className="blog-eyebrow">CATATAN & EKSPLORASI</span>
        <h1>Ide yang dibangun,<br /><em>pelajaran yang dibagikan.</em></h1>
        <p>Tulisan seputar teknologi, AI, programming, dan proses di balik proyek digital.</p>
        <Link className="blog-intro-archive" href="/blog/archive">Jelajahi semua tulisan <span aria-hidden="true">↗</span></Link>
      </section>

      {featuredArticle ? (
        <section className="blog-featured-section">
          <div className="blog-section-heading">
            <span>ARTIKEL PILIHAN</span>
            <span>01 / {String(articles.length).padStart(2, "0")}</span>
          </div>
          <Card article={featuredArticle} featured />
        </section>
      ) : (
        <section className="blog-empty">
          <h2>Ruang tulisan sedang disiapkan.</h2>
          <p>Artikel pertama akan hadir di sini.</p>
        </section>
      )}

      {rest.length > 0 ? (
        <section className="blog-list-section">
          <div className="blog-section-heading">
            <span>ARTIKEL TERBARU · {rest.length} TULISAN</span>
            <Link className="blog-view-all" href="/blog/archive">Semua artikel ↗</Link>
          </div>
          <div className="blog-article-grid">
            {rest.map((article) => <Card key={article.id} article={article} />)}
          </div>
        </section>
      ) : null}
    </main>
  );
}
