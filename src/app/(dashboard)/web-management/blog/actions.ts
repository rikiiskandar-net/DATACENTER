"use server";

import "server-only";
import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth/authorization";
import { createAdminClient } from "@/lib/supabase/admin";

type Row = Record<string, unknown>;
const isRecord=(v:unknown):v is Row=>Boolean(v)&&typeof v==="object"&&!Array.isArray(v);
const validUuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
const slugify=(v:string)=>v.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,70);
function extractText(node:unknown):string{if(!isRecord(node))return "";if(typeof node.text==="string")return node.text;return Array.isArray(node.content)?node.content.map(extractText).join(" "):"";}
async function getWebsiteId(){const admin=createAdminClient();const {data,error}=await admin.from("managed_websites").select("id").eq("site_key","personal-portfolio").single();if(error||!data)throw new Error("Website portfolio tidak ditemukan.");return data.id as string;}

export async function saveBlogArticle(raw:unknown){
 const {userId}=await requirePermission("blog.manage");
 if(!isRecord(raw))throw new Error("Data artikel tidak valid.");
 const {id,title,slug,excerpt="",content,status="draft",scheduledAt="",seoTitle="",seoDescription="",canonicalUrl="",featuredImageUrl="",featuredImageAlt="",featured=false,categories=[],tags=[]}=raw;
 if((id!==undefined&&id!==""&&!validUuid(id))||typeof title!=="string"||!title.trim()||title.length>180||typeof slug!=="string"||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)||slug.length>70||typeof excerpt!=="string"||excerpt.length>320||!isRecord(content)||JSON.stringify(content).length>1048576||!["draft","published","scheduled","archived"].includes(String(status))||typeof scheduledAt!=="string"||(scheduledAt!==""&&!Number.isFinite(Date.parse(scheduledAt)))||(status==="scheduled"&&(!scheduledAt||Date.parse(scheduledAt)<=Date.now()))||typeof seoTitle!=="string"||seoTitle.length>70||typeof seoDescription!=="string"||seoDescription.length>160||typeof canonicalUrl!=="string"||(canonicalUrl!==""&&!/^https:\/\//.test(canonicalUrl))||typeof featuredImageUrl!=="string"||(featuredImageUrl!==""&&!/^https:\/\//.test(featuredImageUrl))||typeof featuredImageAlt!=="string"||featuredImageAlt.length>180||typeof featured!=="boolean"||!Array.isArray(categories)||!categories.every(x=>typeof x==="string"&&x.trim().length<=80)||!Array.isArray(tags)||!tags.every(x=>typeof x==="string"&&x.trim().length<=60))throw new Error("Periksa judul, slug, status, metadata SEO, dan isi artikel.");
 const admin=createAdminClient();const websiteId=await getWebsiteId();const now=new Date().toISOString();const plainText=extractText(content).replace(/\s+/g," ").trim();const readingMinutes=Math.max(1,Math.ceil(plainText.split(/\s+/).filter(Boolean).length/220));
 const payload={website_id:websiteId,title:title.trim(),slug,excerpt,content,plain_text:plainText,featured_image_url:featuredImageUrl||null,featured_image_alt:featuredImageAlt.trim(),featured,author_name:"Riki Iskandar",author_url:"https://rikiiskandar.my.id",status,published_at:status==="published"?now:null,scheduled_at:status==="scheduled"?new Date(scheduledAt).toISOString():null,seo_title:seoTitle.trim()||null,seo_description:seoDescription.trim()||null,canonical_url:canonicalUrl.trim()||null,reading_minutes:readingMinutes,updated_by:userId,updated_at:now};
 let articleId:string;
 if(id){
  const {data:existing,error:readError}=await admin.from("blog_articles").select("id,slug,status,published_at").eq("id",id).eq("website_id",websiteId).single();
  if(readError||!existing)throw new Error("Artikel tidak ditemukan.");
  const {error:updateError}=await admin.from("blog_articles").update({...payload,published_at:status==="published"&&existing.status==="published"?existing.published_at:payload.published_at,slug:existing.slug}).eq("id",id).eq("website_id",websiteId);
  if(updateError)throw new Error("Artikel gagal diperbarui.");
  if(existing.slug!==slug){
   if(existing.status==="published"){const {error}=await admin.rpc("rename_blog_article_slug",{p_website_id:websiteId,p_article_id:id,p_new_slug:slug});if(error)throw new Error("Slug artikel published tidak berubah. Pastikan slug baru tersedia.");}
   else{const {error}=await admin.from("blog_articles").update({slug}).eq("id",id).eq("website_id",websiteId);if(error)throw new Error("Slug sudah digunakan artikel lain.");}
  }
  articleId=id as string;
 }else{
  const {data,error}=await admin.from("blog_articles").insert({...payload,created_by:userId}).select("id").single();
  if(error||!data)throw new Error("Artikel gagal dibuat. Pastikan slug belum digunakan.");articleId=data.id as string;
 }
 const categoryIds:string[]=[];
 for(const name of [...new Set((categories as string[]).map(x=>x.trim()).filter(Boolean))]){const slug=slugify(name);if(!slug)continue;const {data,error}=await admin.from("blog_categories").upsert({website_id:websiteId,name,slug},{onConflict:"website_id,slug"}).select("id").single();if(error||!data)throw new Error("Kategori gagal disimpan.");categoryIds.push(data.id as string);}
 const tagIds:string[]=[];
 for(const name of [...new Set((tags as string[]).map(x=>x.trim()).filter(Boolean))]){const slug=slugify(name);if(!slug)continue;const {data,error}=await admin.from("blog_tags").upsert({website_id:websiteId,name,slug},{onConflict:"website_id,slug"}).select("id").single();if(error||!data)throw new Error("Tag gagal disimpan.");tagIds.push(data.id as string);}
 await admin.from("blog_article_categories").delete().eq("website_id",websiteId).eq("article_id",articleId);
 await admin.from("blog_article_tags").delete().eq("website_id",websiteId).eq("article_id",articleId);
 if(categoryIds.length){const {error}=await admin.from("blog_article_categories").insert(categoryIds.map(category_id=>({website_id:websiteId,article_id:articleId,category_id})));if(error)throw new Error("Relasi kategori gagal disimpan.");}
 if(tagIds.length){const {error}=await admin.from("blog_article_tags").insert(tagIds.map(tag_id=>({website_id:websiteId,article_id:articleId,tag_id})));if(error)throw new Error("Relasi tag gagal disimpan.");}
 await admin.from("audit_logs").insert({actor_id:userId,action:id?"blog.article.updated":"blog.article.created",resource_type:"blog_article",resource_id:articleId,outcome:"success",metadata:{status,slug,scheduled_at:payload.scheduled_at}});
 revalidatePath("/web-management/blog");revalidatePath("/blog");revalidatePath("/blog/"+slug);revalidatePath("/sitemap.xml");return articleId;
}

 
export async function listBlogMedia(){
 await requirePermission("blog.manage");
 const admin=createAdminClient();const websiteId=await getWebsiteId();
 const {data,error}=await admin.from("website_media").select("id,file_name,mime_type,alt_text,storage_path").eq("website_id",websiteId).is("deleted_at",null).like("mime_type","image/%").order("created_at",{ascending:false}).limit(120);
 if(error)throw new Error("Media Library tidak dapat dimuat.");
 return (data??[]).map(item=>({...item,url:admin.storage.from("portfolio-media").getPublicUrl(item.storage_path).data.publicUrl}));
}
