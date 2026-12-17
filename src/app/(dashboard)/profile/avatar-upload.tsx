"use client";
import Image from "next/image";
import {useRef,useState} from "react";
import {useRouter} from "next/navigation";
import {useTranslations} from "next-intl";
import {createBrowserSupabaseClient} from "@/lib/supabase/browser";
const MAX=2*1024*1024,TYPES=new Set(["image/jpeg","image/png","image/webp"]);
export function AvatarUpload({currentUrl,fallback,avatarClassName}:{currentUrl:string|null;fallback:string;avatarClassName:string}){
 const t=useTranslations("Profile"),router=useRouter(),input=useRef<HTMLInputElement>(null);
 const [preview,setPreview]=useState<string|null>(currentUrl),[busy,setBusy]=useState(false),[error,setError]=useState("");
 async function upload(file?:File){
  if(!file)return;setError("");
  if(!TYPES.has(file.type)||file.size>MAX){setError(t("avatarInvalid"));return;}
  let bmp:ImageBitmap|null=null;try{bmp=await createImageBitmap(file);if(bmp.width<64||bmp.height<64||bmp.width>4096||bmp.height>4096){setError(t("avatarInvalid"));return;}}catch{setError(t("avatarInvalid"));return;}finally{bmp?.close();}
  setBusy(true);try{const sb=createBrowserSupabaseClient(),{data,error}=await sb.auth.getUser();if(error||!data.user)throw new Error();
   const path=`${data.user.id}/avatar`,{error:uploadError}=await sb.storage.from("profile-avatars").upload(path,file,{upsert:true,contentType:file.type,cacheControl:"3600"});if(uploadError)throw uploadError;
   const {error:dbError}=await sb.from("user_profiles").update({avatar_url:path}).eq("id",data.user.id);if(dbError)throw dbError;
   const {data:publicData}=sb.storage.from("profile-avatars").getPublicUrl(path);setPreview(`${publicData.publicUrl}?v=${Date.now()}`);router.refresh();
  }catch{setError(t("avatarFailed"));}finally{setBusy(false);if(input.current)input.current.value="";}
 }
 async function remove(){setBusy(true);setError("");try{const sb=createBrowserSupabaseClient(),{data,error}=await sb.auth.getUser();if(error||!data.user)throw new Error();
  const path=`${data.user.id}/avatar`,{error:dbError}=await sb.from("user_profiles").update({avatar_url:null}).eq("id",data.user.id);if(dbError)throw dbError;
  const {error:removeError}=await sb.storage.from("profile-avatars").remove([path]);if(removeError)throw removeError;setPreview(null);router.refresh();
 }catch{setError(t("avatarFailed"));}finally{setBusy(false);}}
 return <div className="grid justify-items-center gap-2"><div className={avatarClassName}>{preview?<Image src={preview} alt={t("avatarAlt")} width={164} height={164} unoptimized priority style={{width:"100%",height:"100%",objectFit:"cover",borderRadius:"inherit"}}/>:fallback}</div>
 <div className="flex flex-wrap justify-center gap-2"><input ref={input} className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" aria-label={t("avatarChoose")} onChange={e=>void upload(e.currentTarget.files?.[0])}/>
 <button className="ui-button ui-button-secondary" type="button" disabled={busy} onClick={()=>input.current?.click()}>{busy?t("avatarUploading"):t("avatarChoose")}</button>{preview?<button className="ui-button ui-button-ghost" type="button" disabled={busy} onClick={()=>void remove()}>{t("avatarRemove")}</button>:null}</div>
 <p className="text-center text-xs text-[var(--muted)]">{t("avatarHelp")}</p>{error?<p className="text-xs text-[var(--danger)]" role="alert">{error}</p>:null}</div>;
}