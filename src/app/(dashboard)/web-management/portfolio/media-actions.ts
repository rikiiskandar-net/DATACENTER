"use server";
import "server-only";
import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth/authorization";
import { createAdminClient } from "@/lib/supabase/admin";

const allowed = new Set(["image/jpeg","image/png","image/webp","image/gif","image/avif"]);
async function getWebsiteId(){const admin=createAdminClient();const {data,error}=await admin.from("managed_websites").select("id").eq("site_key","personal-portfolio").single();if(error||!data)throw new Error("Website tidak ditemukan.");return data.id;}

export async function listPortfolioMedia(){
 await requirePermission("portfolio.read");const admin=createAdminClient();const {data,error}=await admin.from("website_media").select("id,storage_path,file_name,mime_type,file_size,alt_text,created_at").eq("website_id",await getWebsiteId()).is("deleted_at",null).order("created_at",{ascending:false}).limit(200);
 if(error)throw new Error("Media library gagal dimuat.");return (data??[]).map(item=>({...item,url:admin.storage.from("portfolio-media").getPublicUrl(item.storage_path).data.publicUrl}));
}
export async function uploadPortfolioMedia(input:{fileName:string;mimeType:string;base64:string;altText?:string}){
 const {userId}=await requirePermission("portfolio.manage");
 if (!input || typeof input.fileName !== "string" || !input.fileName.trim() || input.fileName.length > 255 ||
     typeof input.mimeType !== "string" || !allowed.has(input.mimeType) ||
     typeof input.base64 !== "string" || !input.base64 || input.base64.length > 12_000_000 ||
     (input.altText !== undefined && (typeof input.altText !== "string" || input.altText.length > 300))) {
   throw new Error("File gambar tidak valid atau format tidak didukung.");
 }
 const bytes=Buffer.from(input.base64,"base64");if(!bytes.length||bytes.length>8*1024*1024)throw new Error("Ukuran gambar maksimal 8 MB.");
 const signatureOk=input.mimeType==="image/jpeg"?bytes[0]===0xff&&bytes[1]===0xd8:
 parsed.data.mimeType==="image/png"?bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):
 parsed.data.mimeType==="image/gif"?bytes.subarray(0,3).toString()==="GIF":
 parsed.data.mimeType==="image/webp"?bytes.subarray(0,4).toString()==="RIFF"&&bytes.subarray(8,12).toString()==="WEBP":
 parsed.data.mimeType==="image/avif"?bytes.subarray(4,12).toString().includes("ftypavif"):false;
 if(!signatureOk)throw new Error("Isi file tidak cocok dengan format gambar yang dipilih.");
 const safeName=input.fileName.normalize("NFKD").replace(/[^a-zA-Z0-9._-]+/g,"-").slice(-120)||"image";
 const path=`personal-portfolio/${crypto.randomUUID()}-${safeName}`;const admin=createAdminClient();
 const {error:uploadError}=await admin.storage.from("portfolio-media").upload(path,bytes,{contentType:parsed.data.mimeType,upsert:false,cacheControl:"31536000"});
 if(uploadError)throw new Error("Upload gambar gagal.");
 const {data,error}=await admin.from("website_media").insert({website_id:await getWebsiteId(),storage_path:path,file_name:parsed.data.fileName,mime_type:parsed.data.mimeType,file_size:bytes.length,alt_text:input.altText??"",created_by:userId}).select("id,storage_path,file_name,mime_type,file_size,alt_text,created_at").single();
 if(error||!data){await admin.storage.from("portfolio-media").remove([path]);throw new Error("Metadata media gagal disimpan.");}
 await admin.from("audit_logs").insert({actor_id:userId,action:"portfolio.media.uploaded",resource_type:"website_media",resource_id:data.id,outcome:"success",metadata:{mime_type:data.mime_type,file_size:data.file_size}});
 revalidatePath("/web-management/portfolio/media");return {...data,url:admin.storage.from("portfolio-media").getPublicUrl(path).data.publicUrl};
}
export async function deletePortfolioMedia(id:string){
 const {userId}=await requirePermission("portfolio.manage");if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))throw new Error("Media tidak valid.");
 const admin=createAdminClient();const {data,error}=await admin.from("website_media").select("storage_path").eq("id",id).eq("website_id",await getWebsiteId()).is("deleted_at",null).single();
 if(error||!data)throw new Error("Media tidak ditemukan.");
 const {error:removeError}=await admin.storage.from("portfolio-media").remove([data.storage_path]);if(removeError)throw new Error("File gagal dihapus dari Storage.");
 const {error:updateError}=await admin.from("website_media").update({deleted_at:new Date().toISOString()}).eq("id",id);if(updateError)throw new Error("Metadata media gagal diperbarui.");
 await admin.from("audit_logs").insert({actor_id:userId,action:"portfolio.media.deleted",resource_type:"website_media",resource_id:id,outcome:"success",metadata:{}});
 revalidatePath("/web-management/portfolio/media");
}