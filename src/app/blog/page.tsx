import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import {
  getBlogCategories, getFeaturedPublishedArticle, getPublishedArticles,
  getPublishedTaxonomyCounts, isOptimizableBlogImage, type BlogArticle,
} from "@/lib/blog/public-data";
import { formatBlogDate } from "@/lib/blog/date-format";

export const revalidate = 300;
export const metadata: Metadata = {
  title: "Blog",
  description: "Ruang baca Riki Iskandar untuk mengeksplorasi teknologi, AI, programming, dan proses membangun produk digital.",
  alternates: { canonical: "https://rikiiskandar.my.id/blog" },
  openGraph: {
    type: "website",
    url: "https://rikiiskandar.my.id/blog",
    title: "Blog — Riki Iskandar",
    description: "Catatan, eksplorasi, dan pelajaran dari dunia teknologi dan produk digital.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Blog — Riki Iskandar",
    description: "Catatan, eksplorasi, dan pelajaran dari dunia teknologi dan produk digital.",
  },
};

function dateLabel(value: string | null) { return formatBlogDate(value); }

function Card({
  article,
  featured = false,
}: {
  article: BlogArticle;
  featured?: boolean;
}) {
  const category = article.categories[0]?.name;

  return (
    <article className={featured ? "blog-featured-card" : "blog-article-card"}>
      <Link
        href={`/blog/${article.slug}`}
        className={featured ? "blog-card-link blog-featured-link" : "blog-card-link blog-recent-link"}
        aria-label={`Baca artikel: ${article.title}`}
      >
        <div className="blog-card-image">
          {article.featured_image_url ? (
            <Image
              src={article.featured_image_url}
              alt={article.featured_image_alt}
              fill
              sizes={featured ? "(max-width: 900px) 100vw, 58vw" : "(max-width: 640px) 100vw, (max-width: 900px) 50vw, 33vw"}
              unoptimized={!isOptimizableBlogImage(article.featured_image_url)}
              priority={featured}
            />
          ) : (
            <div className="blog-card-art" aria-hidden="true">
              <span className="blog-card-art-mark">RI.</span>
              <span className="blog-card-art-caption">IDEAS / NOTES / DIGITAL</span>
              <span className="blog-card-art-orbit" />
            </div>
          )}
          {featured ? <span className="blog-card-image-label">SOROTAN</span> : null}
        </div>

        <div className="blog-card-copy">
          <div className="blog-card-meta">
            {category ? <span>{category}</span> : <span>Catatan</span>}
            {article.published_at ? <time dateTime={article.published_at}>{dateLabel(article.published_at)}</time> : null}
          </div>
          <h2>{article.title}</h2>
          {article.excerpt ? <p>{article.excerpt}</p> : null}
          <div className="blog-card-bottom">
            <small>{article.reading_minutes} menit baca</small>
            <span className="blog-read-more">Baca artikel <span aria-hidden="true">↗</span></span>
          </div>
        </div>
      </Link>
    </article>
  );
}

export default async function BlogHomePage() {
  const [articles, selectedFeatured, categories, taxonomyCounts] = await Promise.all([
    getPublishedArticles(7),
    getFeaturedPublishedArticle().catch(() => null),
    getBlogCategories().catch(() => []),
    getPublishedTaxonomyCounts().catch(() => []),
  ]);
  const featuredArticle = selectedFeatured ?? articles[0] ?? null;
  const recentArticles = articles.filter((article) => article.id !== featuredArticle?.id).slice(0, 6);
  const activeCategoryIds = new Set(taxonomyCounts
    .filter((item) => item.kind === "category" && item.articles > 0)
    .map((item) => item.id));
  const topics = categories.filter((category) => activeCategoryIds.has(category.id)).slice(0, 6);
  const structuredArticles = [
    ...(featuredArticle ? [featuredArticle] : []),
    ...articles.filter((article) => article.id !== featuredArticle?.id),
  ];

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
        description: "Catatan, eksplorasi, dan pelajaran dari dunia teknologi dan produk digital.",
        publisher: { "@id": "https://rikiiskandar.my.id/#person" },
        blogPost: structuredArticles.map((article) => ({
          "@type": "BlogPosting",
          headline: article.title,
          url: `https://rikiiskandar.my.id/blog/${article.slug}`,
          datePublished: article.published_at,
        })),
      },
    ],
  };

  return (
    <main className="blog-main blog-home">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />

      <section className="blog-home-hero" aria-labelledby="blog-home-title">
        <div className="blog-home-hero-copy">
          <span className="blog-eyebrow"><i aria-hidden="true" /> CATATAN & EKSPLORASI</span>
          <h1 id="blog-home-title">Ruang untuk<br /><em>memahami hal baru.</em></h1>
          <p>
            Catatan seputar teknologi, AI, programming, dan produk digital—dari proses
            mencoba, membangun, sampai menemukan hal yang layak dibagikan.
          </p>
          <form action="/blog/search" className="blog-home-search" role="search">
            <label className="sr-only" htmlFor="blog-home-search-input">Cari artikel</label>
            <span aria-hidden="true">⌕</span>
            <input
              id="blog-home-search-input"
              name="q"
              type="search"
              placeholder="Cari topik atau kata kunci…"
              maxLength={80}
            />
            <button type="submit">Cari artikel <span aria-hidden="true">↗</span></button>
          </form>
          <div className="blog-home-note">TEKNOLOGI <span>·</span> IDE <span>·</span> PRODUK DIGITAL</div>
        </div>

        <div className="blog-home-visual" aria-hidden="true">
          <div className="blog-home-visual-top">
            <span>FIELD NOTES</span>
            <span>RI / 001</span>
          </div>
          <div className="blog-home-visual-orbit blog-home-visual-orbit-one" />
          <div className="blog-home-visual-orbit blog-home-visual-orbit-two" />
          <div className="blog-home-visual-core">
            <span className="blog-home-visual-core-kicker">DARI RASA INGIN TAHU</span>
            <strong>IDE<span>.</span></strong>
            <i />
            <strong className="blog-home-visual-insight">INSIGHT</strong>
          </div>
          <div className="blog-home-visual-tag blog-home-visual-tag-ai">AI / SYSTEMS</div>
          <div className="blog-home-visual-tag blog-home-visual-tag-build">BUILD / LEARN</div>
          <div className="blog-home-visual-bottom">
            <span>OBSERVE</span><span>MAKE</span><span>SHARE</span>
          </div>
        </div>
      </section>

      {topics.length > 0 ? (
        <nav className="blog-home-topics" aria-label="Jelajahi topik blog">
          <span className="blog-home-topics-label">JELAJAHI TOPIK</span>
          <div>
            {topics.map((topic) => (
              <Link key={topic.id} href={`/blog/category/${topic.slug}`}>
                {topic.name}<span aria-hidden="true">↗</span>
              </Link>
            ))}
          </div>
        </nav>
      ) : null}

      {featuredArticle ? (
        <section className="blog-featured-section" aria-labelledby="blog-featured-heading">
          <div className="blog-section-heading">
            <div>
              <span className="blog-section-kicker">01 / PILIHAN BACAAN</span>
              <h2 id="blog-featured-heading">Sorotan pilihan</h2>
            </div>
            <Link className="blog-view-all" href="/blog/archive">Jelajahi arsip <span aria-hidden="true">↗</span></Link>
          </div>
          <Card article={featuredArticle} featured />
        </section>
      ) : (
        <section className="blog-empty">
          <h2>Ruang tulisan sedang disiapkan.</h2>
          <p>Artikel pertama akan hadir di sini. Kunjungi lagi untuk menemukan catatan dan eksplorasi terbaru.</p>
        </section>
      )}

      {recentArticles.length > 0 ? (
        <section className="blog-list-section" aria-labelledby="blog-recent-heading">
          <div className="blog-section-heading">
            <div>
              <span className="blog-section-kicker">02 / LANJUTKAN EKSPLORASI</span>
              <h2 id="blog-recent-heading">Bacaan terbaru</h2>
              <p>{recentArticles.length} tulisan lain untuk dibaca berikutnya.</p>
            </div>
            <Link className="blog-view-all" href="/blog/archive">Semua artikel <span aria-hidden="true">↗</span></Link>
          </div>
          <div className="blog-article-grid">
            {recentArticles.map((article) => <Card key={article.id} article={article} />)}
          </div>
        </section>
      ) : null}

      <section className="blog-home-bottom" aria-label="Jelajahi seluruh artikel">
        <div>
          <span>MASIH INGIN MENGEKSPLORASI?</span>
          <h2>Selalu ada hal baru untuk dipahami.</h2>
        </div>
        <Link href="/blog/archive">Lihat semua tulisan <span aria-hidden="true">↗</span></Link>
      </section>
    </main>
  );
}
