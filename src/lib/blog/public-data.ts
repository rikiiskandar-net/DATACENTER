import "server-only";

import { cache } from "react";
import { createAdminClient } from "@/lib/supabase/admin";

export const BLOG_ORIGIN = "https://rikiiskandar.my.id";
export type BlogCategory = { id:string; name:string; slug:string; description:string; seo_title:string|null; seo_description:string|null };
export type BlogTag = { id:string; name:string; slug:string };
export type BlogArticle = {
  id:string; title:string; slug:string; excerpt:string; content:Record<string,unknown>; featured:boolean;
  plain_text:string; featured_image_url:string|null; featured_image_alt:string;
  author_name:string; author_url:string|null; status:string; seo_title:string|null;
  seo_description:string|null; canonical_url:string|null; reading_minutes:number;
  published_at:string|null; updated_at:string; created_at:string;
  categories:BlogCategory[]; tags:BlogTag[];
};

const db = () => createAdminClient();
const isRecord=(value:unknown):value is Record<string,unknown>=>Boolean(value)&&typeof value==="object"&&!Array.isArray(value);
const safeHttps=(value:unknown)=>{if(typeof value!=="string")return null;try{const u=new URL(value);return u.protocol==="https:"?u.toString():null;}catch{return null;}};

export const getBlogWebsite = cache(async()=>{
  const {data,error}=await db().from("managed_websites").select("id,name,primary_domain,settings").eq("site_key","personal-portfolio").maybeSingle();
  if(error||!data)throw new Error("Blog website configuration is unavailable.");
  return data as {id:string;name:string;primary_domain:string;settings:Record<string,unknown>};
});

async function attachTaxonomy(rows:Record<string,unknown>[]):Promise<BlogArticle[]>{
  if(!rows.length)return [];
  const ids=rows.map(row=>String(row.id));
  const [{data:categoryLinks},{data:tagLinks}]=await Promise.all([
    db().from("blog_article_categories").select("article_id,category:blog_categories(id,name,slug,description,seo_title,seo_description)").in("article_id",ids),
    db().from("blog_article_tags").select("article_id,tag:blog_tags(id,name,slug)").in("article_id",ids),
  ]);
  return rows.map(row=>{
    const id=String(row.id);
    const categories=(categoryLinks??[]).filter((link:Record<string,unknown>)=>link.article_id===id).map((link:Record<string,unknown>)=>link.category).filter(isRecord) as unknown as BlogCategory[];
    const tags=(tagLinks??[]).filter((link:Record<string,unknown>)=>link.article_id===id).map((link:Record<string,unknown>)=>link.tag).filter(isRecord) as unknown as BlogTag[];
    return {...row,categories,tags} as BlogArticle;
  });
}

export const getPublishedArticles=cache(async(limit=30)=>{
  const website=await getBlogWebsite();
  const {data,error}=await db().from("blog_articles")
    .select("id,title,slug,excerpt,content,featured,plain_text,featured_image_url,featured_image_alt,author_name,author_url,status,seo_title,seo_description,canonical_url,reading_minutes,published_at,updated_at,created_at")
    .eq("website_id",website.id).eq("status","published").not("published_at","is",null)
    .lte("published_at",new Date().toISOString()).order("published_at",{ascending:false}).limit(Math.min(Math.max(limit,1),100));
  if(error)throw new Error("Published blog articles could not be loaded.");
  return attachTaxonomy(data??[]);
});

export type BlogSitemapArticle = { slug:string; updated_at:string; published_at:string|null };

export const getPublishedArticlesForSitemap=cache(async()=>{
  const website=await getBlogWebsite();
  const pageSize=1000;
  const maximumArticles=45000;
  const queryPage=(page:number)=>db().from("blog_articles")
    .select("slug,updated_at,published_at",{count:page===0?"exact":undefined})
    .eq("website_id",website.id).eq("status","published").not("published_at","is",null)
    .lte("published_at",new Date().toISOString())
    .order("published_at",{ascending:false})
    .range(page*pageSize,(page+1)*pageSize-1);

  const first=await queryPage(0);
  if(first.error)throw new Error("Sitemap articles could not be loaded.");
  const total=Math.min(first.count??first.data?.length??0,maximumArticles);
  const pages=Math.ceil(total/pageSize);
  const rows:BlogSitemapArticle[]=[...(first.data??[])] as BlogSitemapArticle[];

  for(let start=1;start<pages;start+=5){
    const batch=Array.from({length:Math.min(5,pages-start)},(_,index)=>start+index);
    const results=await Promise.all(batch.map(queryPage));
    for(const result of results){
      if(result.error)throw new Error("Sitemap articles could not be loaded.");
      rows.push(...((result.data??[]) as BlogSitemapArticle[]));
    }
  }
  return rows.slice(0,maximumArticles);
});

export const getPublishedTaxonomyCounts=cache(async()=>{
  const website=await getBlogWebsite();
  const {data,error}=await db().rpc("blog_taxonomy_counts",{p_website_id:website.id});
  if(error)throw new Error("Published taxonomy counts could not be loaded.");
  return (data??[]) as {kind:"category"|"tag";id:string;articles:number}[];
});

export const getPublishedArticlesPage=cache(async(requestedPage=1,pageSize=12)=>{
  const website=await getBlogWebsite();
  const safePageSize=Math.min(Math.max(Math.floor(pageSize)||12,1),30);
  const safeRequestedPage=Math.min(Math.max(Math.floor(requestedPage)||1,1),10000);
  const queryPage=(page:number)=>db().from("blog_articles")
    .select("id,title,slug,excerpt,content,featured,plain_text,featured_image_url,featured_image_alt,author_name,author_url,status,seo_title,seo_description,canonical_url,reading_minutes,published_at,updated_at,created_at",{count:"exact"})
    .eq("website_id",website.id).eq("status","published").not("published_at","is",null)
    .lte("published_at",new Date().toISOString())
    .order("published_at",{ascending:false})
    .range((page-1)*safePageSize,page*safePageSize-1);
  const first=await queryPage(safeRequestedPage);
  if(first.error)throw new Error("Blog archive could not be loaded.");
  const totalCount=first.count??0;
  const totalPages=Math.max(1,Math.ceil(totalCount/safePageSize));
  const page=Math.min(safeRequestedPage,totalPages);
  let rows=first.data??[];
  if(page!==safeRequestedPage){
    const corrected=await queryPage(page);
    if(corrected.error)throw new Error("Blog archive could not be loaded.");
    rows=corrected.data??[];
  }
  return {articles:await attachTaxonomy(rows),totalCount,page,totalPages,pageSize:safePageSize};
});

export const getPublishedArticleBySlug=cache(async(slug:string)=>{
  const website=await getBlogWebsite();
  const {data,error}=await db().from("blog_articles")
    .select("id,title,slug,excerpt,content,featured,plain_text,featured_image_url,featured_image_alt,author_name,author_url,status,seo_title,seo_description,canonical_url,reading_minutes,published_at,updated_at,created_at")
    .eq("website_id",website.id).eq("slug",slug).eq("status","published")
    .not("published_at","is",null).lte("published_at",new Date().toISOString()).maybeSingle();
  if(error||!data)return null;
  return (await attachTaxonomy([data]))[0]??null;
});

export async function getSlugRedirect(slug:string){
  const website=await getBlogWebsite();
  const {data}=await db().from("blog_slug_redirects").select("new_slug,status_code").eq("website_id",website.id).eq("old_slug",slug).maybeSingle();
  return data as {new_slug:string;status_code:301}|null;
}

export const getBlogCategories=cache(async()=>{
  const website=await getBlogWebsite();
  const {data,error}=await db().from("blog_categories").select("id,name,slug,description,seo_title,seo_description").eq("website_id",website.id).order("name");
  if(error)throw new Error("Blog categories could not be loaded.");
  return (data??[]) as BlogCategory[];
});

export const getBlogTags=cache(async()=>{
  const website=await getBlogWebsite();
  const {data,error}=await db().from("blog_tags").select("id,name,slug").eq("website_id",website.id).order("name");
  if(error)throw new Error("Blog tags could not be loaded.");
  return (data??[]) as BlogTag[];
});

export async function getArticlesByCategory(slug:string){
  const website=await getBlogWebsite();
  const {data:category}=await db().from("blog_categories").select("id,name,slug,description,seo_title,seo_description").eq("website_id",website.id).eq("slug",slug).maybeSingle();
  if(!category)return null;
  const {data:links,error}=await db().from("blog_article_categories").select("article_id").eq("website_id",website.id).eq("category_id",category.id);
  if(error)throw new Error("Category articles could not be loaded.");
  const ids=(links??[]).map((x:Record<string,unknown>)=>String(x.article_id));
  if(!ids.length)return {category:category as BlogCategory,articles:[] as BlogArticle[]};
  const articles=await getPublishedArticles(100);
  return {category:category as BlogCategory,articles:articles.filter(article=>ids.includes(article.id))};
}

export async function getArticlesByTag(slug:string){
  const website=await getBlogWebsite();
  const {data:tag}=await db().from("blog_tags").select("id,name,slug").eq("website_id",website.id).eq("slug",slug).maybeSingle();
  if(!tag)return null;
  const {data:links,error}=await db().from("blog_article_tags").select("article_id").eq("website_id",website.id).eq("tag_id",tag.id);
  if(error)throw new Error("Tag articles could not be loaded.");
  const ids=(links??[]).map((x:Record<string,unknown>)=>String(x.article_id));
  const articles=ids.length?await getPublishedArticles(100):[];
  return {tag:tag as BlogTag,articles:articles.filter(article=>ids.includes(article.id))};
}

export async function searchPublishedArticles(query:string){
  const normalized=query.trim().replace(/[,%()]/g," ").slice(0,80);
  if(!normalized)return [];
  const website=await getBlogWebsite();
  const {data,error}=await db().from("blog_articles")
    .select("id,title,slug,excerpt,content,featured,plain_text,featured_image_url,featured_image_alt,author_name,author_url,status,seo_title,seo_description,canonical_url,reading_minutes,published_at,updated_at,created_at")
    .eq("website_id",website.id).eq("status","published").not("published_at","is",null)
    .lte("published_at",new Date().toISOString())
    .or(`title.ilike.%${normalized}%,excerpt.ilike.%${normalized}%,plain_text.ilike.%${normalized}%`)
    .order("published_at",{ascending:false}).limit(30);
  if(error)throw new Error("Blog search failed.");
  return attachTaxonomy(data??[]);
}

export function absoluteBlogUrl(path:string){return new URL(path,BLOG_ORIGIN).toString();}
export function articleMetadata(article:BlogArticle){
  const title=article.seo_title?.trim()||article.title;
  const description=article.seo_description?.trim()||article.excerpt.trim()||article.plain_text.replace(/\s+/g," ").slice(0,155);
  const canonical=article.canonical_url&&safeHttps(article.canonical_url)?article.canonical_url:absoluteBlogUrl(`/blog/${article.slug}`);
  return {title,description,canonical,image:safeHttps(article.featured_image_url)??undefined};
}
export function safeBlogImage(value:unknown){return safeHttps(value);}
export function isOptimizableBlogImage(value:unknown){
  const safe=safeHttps(value);if(!safe)return false;
  try{const host=new URL(process.env.NEXT_PUBLIC_SUPABASE_URL??"").hostname;const image=new URL(safe);return Boolean(host)&&image.hostname===host&&image.pathname.startsWith("/storage/v1/object/public/");}catch{return false;}
}
