import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth/authorization";
import { createAdminClient } from "@/lib/supabase/admin";
import { getBlogWebsite } from "@/lib/blog/public-data";
import { BlogContent } from "@/lib/blog/content-renderer";

export const dynamic="force-dynamic";
export const metadata:Metadata={title:"Pratinjau Artikel | Riki Iskandar",robots:{index:false,follow:false}};
export default async function BlogArticlePreview({params}:{params:Promise<{id:string}>}){
 await requirePermission("blog.manage");
 const {id}=await params;
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))notFound();
 const website=await getBlogWebsite();const admin=createAdminClient();
 const {data:article,error}=await admin.from("blog_articles").select("id,title,slug,excerpt,content,featured_image_url,featured_image_alt,author_name,status,scheduled_at,updated_at").eq("id",id).eq("website_id",website.id).maybeSingle();
 if(error||!article)notFound();
 return <main className="blog-main blog-article-main">
  <div className="blog-preview-notice"><strong>MODE PRATINJAU · {article.status.toUpperCase()}</strong><span>Hanya admin dengan izin blog.manage yang dapat melihat halaman ini. Tidak diindeks mesin pencari.</span></div>
  <article><header className="blog-article-header"><h1>{article.title}</h1>{article.excerpt?<p className="blog-article-excerpt">{article.excerpt}</p>:null}<div className="blog-byline"><span>{article.author_name}</span><time>{new Date(article.updated_at).toLocaleDateString("id-ID")}</time></div></header>
   {article.featured_image_url?<figure className="blog-hero-image"><Image src={article.featured_image_url} alt={article.featured_image_alt} width={1200} height={675} unoptimized/></figure>:null}
   <div className="blog-reading-layout"><div/><div className="blog-article-body"><BlogContent content={article.content as Record<string,unknown>}/></div></div>
  </article>
 </main>;
}
