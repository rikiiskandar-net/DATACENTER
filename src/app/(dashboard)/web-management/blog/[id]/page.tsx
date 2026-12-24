import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageContainer } from "@/components/content/page-container";
import { PageHeader } from "@/components/content/page-header";
import { requirePermission } from "@/lib/auth/authorization";
import { createAdminClient } from "@/lib/supabase/admin";
import { BlogArticleEditor } from "../blog-article-editor";
import "../blog-admin.css";

export const metadata:Metadata={title:"Article Editor | DATACENTER",robots:{index:false,follow:false}};
export default async function EditBlogArticlePage({params}:{params:Promise<{id:string}>}){
 await requirePermission("blog.manage");const {id}=await params;
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))notFound();
 const admin=createAdminClient();const {data:site}=await admin.from("managed_websites").select("id").eq("site_key","personal-portfolio").single();
 const {data:article,error}=await admin.from("blog_articles").select("id,title,slug,excerpt,content,status,seo_title,seo_description,canonical_url,featured_image_url,featured_image_alt,blog_article_categories(category:blog_categories(name)),blog_article_tags(tag:blog_tags(name))").eq("id",id).eq("website_id",site?.id??"").maybeSingle();
 if(error||!article)notFound();
 const categories=(article.blog_article_categories??[]).map((x:{category:{name:string}|null})=>x.category).filter((x):x is {name:string}=>Boolean(x));
 const tags=(article.blog_article_tags??[]).map((x:{tag:{name:string}|null})=>x.tag).filter((x):x is {name:string}=>Boolean(x));
 return <PageContainer className="blog-admin-page"><PageHeader eyebrow="BLOG EDITOR" title="Edit artikel" description="Perbarui konten dan metadata artikel." actions={<Link className="ui-button ui-button-outline ui-button-md" href="/web-management/blog">← Kembali ke Blog</Link>}/><BlogArticleEditor initial={{...article,categories,tags}}/></PageContainer>;
}
