import Image from "next/image";
import Link from "next/link";
import type { BlogArticle } from "@/lib/blog/public-data";
import { formatBlogDate } from "@/lib/blog/date-format";
import { isOptimizableBlogImage } from "@/lib/blog/public-data";

type BlogArticleCardProps = { article: BlogArticle; variant?: "grid" | "compact" };

export function BlogArticleCard({ article, variant = "grid" }: BlogArticleCardProps) {
  const compact = variant === "compact";
  const category = article.categories[0]?.name ?? "Artikel";
  const readingMinutes = Math.max(1, article.reading_minutes || 1);

  return (
    <article className={`blog-archive-card${compact ? " blog-archive-card--compact" : ""}`}>
      <Link href={`/blog/${article.slug}`} className="blog-archive-card-link"
        aria-label={`Baca artikel: ${article.title}`}>
        <div className={article.featured_image_url ? "blog-archive-card-media" : "blog-archive-card-art"}
          aria-hidden={!article.featured_image_url}>
          {article.featured_image_url ? (
            <Image src={article.featured_image_url}
              alt={article.featured_image_alt || article.title} fill
              sizes={compact ? "(max-width: 560px) 100vw, 240px" : "(max-width: 700px) 100vw, (max-width: 1100px) 50vw, 33vw"}
              unoptimized={!isOptimizableBlogImage(article.featured_image_url)} />
          ) : <span aria-hidden="true">RI.</span>}
        </div>
        <div className="blog-archive-card-copy">
          <div className="blog-archive-card-meta">
            <span>{category}</span>
            {article.published_at ? <time dateTime={article.published_at}>{formatBlogDate(article.published_at)}</time> : null}
          </div>
          <h2>{article.title}</h2>
          {article.excerpt ? <p>{article.excerpt}</p> : null}
          <span className="blog-archive-card-cta">
            <span>{readingMinutes} menit baca</span>
            <strong>Baca artikel <span aria-hidden="true">↗</span></strong>
          </span>
        </div>
      </Link>
    </article>
  );
}
