"use client";
import {useState,useTransition} from "react";
import {useRouter} from "next/navigation";
import {CloudIcon} from "@solar-icons/react/linear/cloud";
import {DocumentTextIcon} from "@solar-icons/react/linear/document-text";
import {AltArrowRightIcon} from "@solar-icons/react/linear/alt-arrow-right";
import {createBrowserSupabaseClient} from "@/lib/supabase/browser";
import {deletePortfolioMedia,createPortfolioMediaUpload,completePortfolioMediaUpload} from "./media-actions";
import "./media-library.css";
type Media={id:string;file_name:string;mime_type:string;file_size:number;alt_text:string;created_at:string;url:string};
const allowedTypes=["image/jpeg","image/png","image/webp","image/gif","image/avif"];
export function MediaLibrary({initialMedia}:{initialMedia:Media[]}){
 const [media,setMedia]=useState(initialMedia);const [busy,startTransition]=useTransition();const [message,setMessage]=useState("");const router=useRouter();
 async function upload(files:FileList|null){
  if(!files?.length)return;const file=files[0];
  if(!allowedTypes.includes(file.type)){setMessage("Format yang didukung: JPG, PNG, WebP, GIF, AVIF.");return;}
  if(file.size<=0||file.size>8*1024*1024){setMessage("Ukuran file harus lebih dari 0 dan maksimal 8 MB.");return;}
  startTransition(async()=>{let path:string|undefined;try{
   const metadata={fileName:file.name,mimeType:file.type,fileSize:file.size};
   const signed=await createPortfolioMediaUpload(metadata);path=signed.path;
   const supabase=createBrowserSupabaseClient();
   const {error}=await supabase.storage.from("portfolio-media").uploadToSignedUrl(signed.path,signed.token,file,{contentType:file.type,cacheControl:"31536000"});
   if(error)throw new Error("Upload ke Storage gagal. Silakan coba kembali.");
   const saved=await completePortfolioMediaUpload({...metadata,path:signed.path});
   setMedia(old=>[saved,...old]);setMessage("Gambar berhasil diunggah.");router.refresh();
  }catch(e){setMessage(e instanceof Error?e.message:"Upload gagal.");}});
 }
 function remove(item:Media){if(!window.confirm(`Hapus ${item.file_name} dari Media Library?`))return;startTransition(async()=>{try{await deletePortfolioMedia(item.id);setMedia(old=>old.filter(x=>x.id!==item.id));setMessage("Media dihapus.");}catch(e){setMessage(e instanceof Error?e.message:"Gagal menghapus media.");}});}
 async function copy(url:string){try{await navigator.clipboard.writeText(url);setMessage("URL gambar disalin.");}catch{setMessage("Browser tidak mengizinkan akses clipboard.");}}
 return <section className="media-library"><div className="media-toolbar"><div><span className="cms-eyebrow">ASSET MANAGEMENT</span><h2>Media Library</h2><p>Kelola gambar yang digunakan di website portfolio.</p></div><label className="cms-primary media-upload"><CloudIcon size={17}/>{busy?"Memproses…":"Upload gambar"}<input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" disabled={busy} onChange={e=>{void upload(e.target.files);e.currentTarget.value="";}}/></label></div>{message?<p className="cms-feedback" role="status">{message}</p>:null}<div className="media-grid">{media.length?media.map(item=><article key={item.id} className="media-card"><div className="media-preview"><img src={item.url} alt={item.alt_text||item.file_name}/></div><div className="media-info"><strong title={item.file_name}>{item.file_name}</strong><span>{(item.file_size/1024).toFixed(0)} KB · {item.mime_type.replace("image/","").toUpperCase()}</span><div><button onClick={()=>void copy(item.url)}><DocumentTextIcon size={14}/> Salin URL</button><button className="media-delete" disabled={busy} onClick={()=>remove(item)}><AltArrowRightIcon size={14}/></button></div></div></article>):<div className="media-empty"><CloudIcon size={25}/><strong>Belum ada media</strong><p>Upload gambar pertama untuk digunakan di Portfolio.</p></div>}</div></section>;
}
