import type { MetadataRoute } from "next";
import { absoluteBlogUrl, getBlogCategories, getBlogTags, getPublishedArticles } from "@/lib/blog/public-data";

export const revalidate=3600;
export default async function sitemap():Promise<MetadataRoute.Sitemap>{
 const articles=await getPublishedArticles(100).catch(()=>[]);
 const categories=await getBlogCategories().catch(()=>[]);
 const tags=await getBlogTags().catch(()=>[]);
 const fixed:MetadataRoute.Sitemap=[
  {url:"https://rikiiskandar.my.id",changeFrequency:"weekly",priority:1},
  {url:absoluteBlogUrl("/blog"),changeFrequency:"daily",priority:0.9},
 ];
 return [...fixed,
  ...articles.map(article=>({url:absoluteBlogUrl(`/blog/${article.slug}`),lastModified:new Date(article.updated_at),changeFrequency:"monthly" as const,priority:0.8})),
  ...categories.map(category=>({url:absoluteBlogUrl(`/blog/category/${category.slug}`),changeFrequency:"weekly" as const,priority:0.6})),
  ...tags.map(tag=>({url:absoluteBlogUrl(`/blog/tag/${tag.slug}`),changeFrequency:"weekly" as const,priority:0.4})),
 ];
}
