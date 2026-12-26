import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { BlogContent, getBlogHeadings } from "@/lib/blog/content-renderer";
import { BlogReadingTools } from "@/components/blog/blog-reading-tools";
import {
  articleMetadata,
  getPublishedArticleBySlug,
  getPublishedArticles,
  getSlugRedirect,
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

  if (!article) {
    const old = await getSlugRedirect(slug);
    if (old) permanentRedirect(`/blog/${old.new_slug}`);
    notFound();
  }

  const [allArticles] = await Promise.all([getPublishedArticles(12)]);
  const related = allArticles
    .filter(
      (item) =>
        item.id !== article.id &&
        item.categories.some((category) =>
          article.categories.some((current) => current.id === category.id),
        ),
    )
    .slice(0, 3);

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

  return (
    <main className="blog-main blog-article-main">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify([schema, breadcrumb]).replace(/</g, "\\u003c"),
        }}
      />
      <nav className="blog-breadcrumb" aria-label="Breadcrumb">
        <Link href="/">Beranda</Link><span>/</span><Link href="/blog">Blog</Link>
        <span>/</span><span>{article.title}</span>
      </nav>

      <article>
        <header className="blog-article-header">
          <div className="blog-article-categories">
            {article.categories.map((category) => (
              <Link key={category.id} href={`/blog/category/${category.slug}`}>
                {category.name}
              </Link>
            ))}
          </div>
          <h1>{article.title}</h1>
          <p className="blog-article-excerpt">{article.excerpt}</p>
          <div className="blog-byline">
            <span>{article.author_name}</span>
            <time dateTime={article.published_at ?? undefined}>{dateLabel(article.published_at)}</time>
            <span>{article.reading_minutes} menit baca</span>
          </div>
        </header>

        <BlogReadingTools title={article.title} />

        {article.featured_image_url ? (
          <figure className="blog-hero-image">
            <Image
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
          {headings.length > 1 ? (
            <aside className="blog-toc" aria-label="Daftar isi artikel">
              <strong>Di artikel ini</strong>
              <nav>
                {headings.map((heading) => (
                  <a
                    key={heading.id}
                    href={`#${heading.id}`}
                    className={`blog-toc-level-${heading.level}`}
                  >
                    {heading.text}
                  </a>
                ))}
              </nav>
            </aside>
          ) : null}
          <div className="blog-article-body">
            <BlogContent content={article.content} />
          </div>
        </div>
      </article>

      {article.tags.length > 0 ? (
        <div className="blog-tags">
          {article.tags.map((tag) => (
            <Link key={tag.id} href={`/blog/tag/${tag.slug}`}>#{tag.name}</Link>
          ))}
        </div>
      ) : null}

      {related.length > 0 ? (
        <section className="blog-related">
          <div className="blog-section-heading"><span>LANJUTKAN MEMBACA</span></div>
          <div className="blog-article-grid">
            {related.map((item) => (
              <Link className="blog-related-card" key={item.id} href={`/blog/${item.slug}`}>
                <small>{item.categories[0]?.name ?? "Artikel"}</small>
                <strong>{item.title}</strong>
                <span>Baca artikel ↗</span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </main>
  );
}
