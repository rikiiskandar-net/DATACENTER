"use server";
import "server-only";
import {revalidatePath} from "next/cache";
import {requirePermission} from "@/lib/auth/authorization";
import {createAdminClient} from "@/lib/supabase/admin";
export async function savePortfolioSettings(input:{name:string;domain:string;seoTitle:string;seoDescription:string;ogImageUrl:string}){
 const {userId}=await requirePermission("portfolio.manage");
 if(!input||typeof input.name!=="string"||input.name.trim().length<1||input.name.trim().length>120||typeof input.domain!=="string"||!/^[a-z0-9.-]+$/.test(input.domain)||input.domain.length>253||typeof input.seoTitle!=="string"||input.seoTitle.length>70||typeof input.seoDescription!=="string"||input.seoDescription.length>160||typeof input.ogImageUrl!=="string")throw new Error("Pengaturan tidak valid.");
 if(input.ogImageUrl){try{const url=new URL(input.ogImageUrl);if(url.protocol!=="https:")throw new Error();}catch{throw new Error("OG image harus menggunakan URL HTTPS yang valid.");}}
 const admin=createAdminClient();const {data:site,error:readError}=await admin.from("managed_websites").select("id,settings").eq("site_key","personal-portfolio").single();
 if(readError||!site)throw new Error("Website tidak ditemukan.");
 const current=site.settings&&typeof site.settings==="object"&&!Array.isArray(site.settings)?site.settings as Record<string,unknown>:{};
 const settings={...current,seo:{title:input.seoTitle.trim(),description:input.seoDescription.trim(),ogImageUrl:input.ogImageUrl.trim()}};
 const {error}=await admin.from("managed_websites").update({name:input.name.trim(),primary_domain:input.domain.toLowerCase(),settings,updated_at:new Date().toISOString()}).eq("id",site.id);
 if(error)throw new Error("Pengaturan website gagal disimpan.");
 await admin.from("audit_logs").insert({actor_id:userId,action:"portfolio.settings.updated",resource_type:"managed_website",resource_id:site.id,outcome:"success",metadata:{seo_updated:true}});
 revalidatePath("/web-management/portfolio/settings");revalidatePath("/portfolio");revalidatePath("/");
}