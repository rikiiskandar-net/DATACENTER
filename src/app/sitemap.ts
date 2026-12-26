import type { MetadataRoute } from "next";
import {
  absoluteBlogUrl,
  getBlogCategories,
  getBlogTags,
  getPublishedArticlesForSitemap,
  getPublishedTaxonomyCounts,
} from "@/lib/blog/public-data";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [articles, categories, tags, taxonomyCounts] = await Promise.all([
    getPublishedArticlesForSitemap(),
    getBlogCategories(),
    getBlogTags(),
    getPublishedTaxonomyCounts(),
  ]);

  const categoryIds = new Set(
    taxonomyCounts
      .filter((item) => item.kind === "category" && item.articles > 0)
      .map((item) => item.id),
  );
  const tagIds = new Set(
    taxonomyCounts
      .filter((item) => item.kind === "tag" && item.articles > 0)
      .map((item) => item.id),
  );

  const fixed: MetadataRoute.Sitemap = [
    { url: "https://rikiiskandar.my.id", changeFrequency: "weekly", priority: 1 },
    { url: absoluteBlogUrl("/blog"), changeFrequency: "daily", priority: 0.9 },
    { url: absoluteBlogUrl("/blog/archive"), changeFrequency: "daily", priority: 0.7 },
  ];

  return [
    ...fixed,
    ...articles.map((article) => ({
      url: absoluteBlogUrl(`/blog/${article.slug}`),
      lastModified: new Date(article.updated_at),
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    ...categories
      .filter((category) => categoryIds.has(category.id))
      .slice(0, 2500)
      .map((category) => ({
        url: absoluteBlogUrl(`/blog/category/${category.slug}`),
        changeFrequency: "weekly" as const,
        priority: 0.6,
      })),
    ...tags
      .filter((tag) => tagIds.has(tag.id))
      .slice(0, 2500)
      .map((tag) => ({
        url: absoluteBlogUrl(`/blog/tag/${tag.slug}`),
        changeFrequency: "weekly" as const,
        priority: 0.4,
      })),
  ];
}
