"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AddCircleIcon } from "@solar-icons/react/linear/add-circle";
import { CheckCircleIcon } from "@solar-icons/react/linear/check-circle";
import { DocumentTextIcon } from "@solar-icons/react/linear/document-text";
import { WidgetIcon } from "@solar-icons/react/linear/widget";
import { FolderIcon } from "@solar-icons/react/linear/folder";
import { UsersGroupRoundedIcon } from "@solar-icons/react/linear/users-group-rounded";
import { CodeIcon } from "@solar-icons/react/linear/code";
import { changePortfolioStatus, deletePortfolioContent, savePortfolioContent } from "./actions";
import { PortfolioImageField } from "./portfolio-image-field";
import { SocialIcon, type SocialPlatform } from "@/components/social-icons";
import "./content-manager.css";
import "./portfolio-image-field.css";

type ContentType = "profile" | "project" | "gallery" | "journal" | "development_log";
type Status = "draft" | "published" | "scheduled" | "archived" | "trash";
type Item = { id:string; content_type:ContentType; title:string; slug:string; excerpt:string; body:Record<string,unknown>; metadata:Record<string,unknown>; status:Status; sort_order:number; published_at:string|null; scheduled_at:string|null; updated_at:string };
const modules: {type:ContentType;label:string;description:string;Icon:React.ElementType<{size?:number}>}[] = [
 {type:"profile",label:"Profil",description:"Identitas, bio, kontak, dan tautan sosial",Icon:UsersGroupRoundedIcon},
 {type:"project",label:"Projects",description:"Karya, status, teknologi, dan tautan proyek",Icon:FolderIcon},
 {type:"gallery",label:"Gallery",description:"Catatan visual dan aset pilihan",Icon:WidgetIcon},
 {type:"journal",label:"Journal",description:"Tulisan, ide, dan cerita personal",Icon:DocumentTextIcon},
 {type:"development_log",label:"Development Log",description:"Catatan progres dan milestone",Icon:CodeIcon},
];
const blank = (type:ContentType):Item=>({id:"",content_type:type,title:"",slug:type==="profile"?"profile":"",excerpt:"",body:{},metadata:{},status:"draft",sort_order:0,published_at:null,scheduled_at:null,updated_at:""});
const socialPresets: { key: SocialPlatform; label: string; placeholder: string }[] = [
  { key: "facebook", label: "Facebook", placeholder: "https://facebook.com/username" },
  { key: "instagram", label: "Instagram", placeholder: "https://instagram.com/username" },
  { key: "whatsapp", label: "WhatsApp", placeholder: "https://wa.me/6281234567890" },
  { key: "youtube", label: "YouTube", placeholder: "https://youtube.com/@username" },
  { key: "tiktok", label: "TikTok", placeholder: "https://tiktok.com/@username" },
];
const slugify=(v:string)=>v.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,180);

export function ContentManager({initialItems}:{initialItems:Item[]}) {
 const [items,setItems]=useState(initialItems);
 const [type,setType]=useState<ContentType>("profile");
 const [status,setStatus]=useState<"all"|Status>("all");
 const [editing,setEditing]=useState<Item|null>(null);
 const [busy,startTransition]=useTransition();
 const [message,setMessage]=useState("");
 const [metadataDraft,setMetadataDraft]=useState("{}");
 const router=useRouter();
 useEffect(()=>{if(!editing)return;const onKey=(e:KeyboardEvent)=>{if(e.key==="Escape")setEditing(null);};window.addEventListener("keydown",onKey);return()=>window.removeEventListener("keydown",onKey);},[editing]);
 const visible=useMemo(()=>items.filter(x=>x.content_type===type&&(status==="all"||x.status===status)),[items,type,status]);
 const active=modules.find(x=>x.type===type)!;
 function refresh(){router.refresh();setMessage("Perubahan berhasil disimpan.");}
 function save(){
  if(!editing)return;
  let metadata:Record<string,unknown>;
  try{const parsed:unknown=JSON.parse(metadataDraft);if(!parsed||typeof parsed!=="object"||Array.isArray(parsed))throw new Error();metadata=parsed as Record<string,unknown>;}catch{setMessage("Metadata harus berupa JSON object yang valid.");return;}
  startTransition(async()=>{try{const id=await savePortfolioContent({...editing,metadata,contentType:editing.content_type,sortOrder:Number(editing.sort_order)||0,scheduledAt:editing.scheduled_at ? new Date(editing.scheduled_at).toISOString() : ""});const saved={...editing,id,metadata,updated_at:new Date().toISOString()};setItems(old=>editing.id?old.map(item=>item.id===id?saved:item):[saved,...old]);setEditing(null);refresh();}catch(e){setMessage(e instanceof Error?e.message:"Gagal menyimpan konten.");}});
 }
 function statusChange(item:Item,next:Status){
  startTransition(async()=>{try{await changePortfolioStatus(item.id,next);setItems(old=>old.map(x=>x.id===item.id?{...x,status:next}:x));setMessage("Status konten diperbarui.");router.refresh();}catch(e){setMessage(e instanceof Error?e.message:"Operasi gagal.");}});
 }
 function remove(item:Item){if(!window.confirm("Pindahkan konten ini ke Trash?"))return;startTransition(async()=>{try{await deletePortfolioContent(item.id);setItems(old=>old.map(x=>x.id===item.id?{...x,status:"trash"}:x));setMessage("Konten dipindahkan ke Trash.");router.refresh();}catch(e){setMessage(e instanceof Error?e.message:"Operasi gagal.");}});}
 return <div className="cms-workspace">
  <div className="cms-module-tabs">{modules.map(m=><button key={m.type} className={type===m.type?"is-active":""} onClick={()=>{setType(m.type);setEditing(null);}}><m.Icon size={18}/><span>{m.label}</span><small>{items.filter(x=>x.content_type===m.type&&x.status!=="trash").length}</small></button>)}</div>
  <div className="cms-toolbar"><div><span className="cms-eyebrow">WEBSITE CONTENT</span><h2>{active.label}</h2><p>{active.description}</p></div><button className="cms-primary" onClick={()=>{const next=blank(type);setEditing(next);setMetadataDraft(JSON.stringify(next.metadata,null,2));}}><AddCircleIcon size={17}/> Tambah {active.label}</button></div>
  <div className="cms-filters"><label>Filter status <select value={status} onChange={e=>setStatus(e.target.value as "all"|Status)}><option value="all">Semua status</option><option value="draft">Draft</option><option value="published">Published</option><option value="scheduled">Scheduled</option><option value="archived">Archived</option><option value="trash">Trash</option></select></label><span>{visible.length} konten</span></div>
  {message?<p className="cms-feedback" role="status">{message}</p>:null}
  <div className="cms-list">{visible.length?visible.map(item=><article className="cms-item" key={item.id}><div className="cms-item-main"><span className={"cms-status status-"+item.status}>{item.status}</span><h3>{item.title}</h3><p>{item.excerpt||item.slug}</p><small>Diubah {new Date(item.updated_at).toLocaleDateString("id-ID")}</small></div><div className="cms-item-actions"><button onClick={()=>{setEditing(item);setMetadataDraft(JSON.stringify(item.metadata,null,2));}}>Edit</button>{item.status!=="published"?<button onClick={()=>statusChange(item,"published")}>Publish</button>:<button onClick={()=>statusChange(item,"draft")}>Unpublish</button>}{item.status!=="trash"?<button className="is-danger" onClick={()=>remove(item)}>Trash</button>:<button onClick={()=>statusChange(item,"draft")}>Restore</button>}</div></article>):<div className="cms-empty"><span className="cms-empty-icon"><active.Icon size={23}/></span><strong>Belum ada {active.label.toLowerCase()}</strong><p>Tambahkan konten pertama untuk mulai mengisi website portfolio.</p><button className="cms-primary" onClick={()=>{const next=blank(type);setEditing(next);setMetadataDraft(JSON.stringify(next.metadata,null,2));}}><AddCircleIcon size={16}/> Buat konten</button></div>}</div>
  {editing?<div className="cms-modal-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setEditing(null);}}><section className="cms-modal" role="dialog" aria-modal="true" aria-labelledby="cms-editor-title"><header><div><span className="cms-eyebrow">CONTENT EDITOR</span><h2 id="cms-editor-title">{editing.id?"Edit konten":"Konten baru"}</h2></div><button onClick={()=>setEditing(null)} aria-label="Tutup editor">×</button></header><div className="cms-form"><label>Judul<input value={editing.title} maxLength={180} onChange={e=>setEditing({...editing,title:e.target.value,slug:editing.content_type==="profile"?"profile":editing.id?editing.slug:slugify(e.target.value)})}/></label><label>Slug<input value={editing.slug} disabled={editing.content_type==="profile"} onChange={e=>setEditing({...editing,slug:slugify(e.target.value)})}/><small>URL unik untuk konten ini.</small></label><label>Ringkasan<textarea rows={3} maxLength={500} value={editing.excerpt} onChange={e=>setEditing({...editing,excerpt:e.target.value})}/></label><label>Isi konten<textarea className="cms-body-input" rows={9} value={String(editing.body.text??"")} onChange={e=>setEditing({...editing,body:{...editing.body,text:e.target.value}})} placeholder="Tulis isi konten di sini…"/></label><div className="cms-form-row"><label>Status<select value={editing.status} onChange={e=>setEditing({...editing,status:e.target.value as Status})}><option value="draft">Draft</option><option value="published">Published</option><option value="scheduled">Scheduled</option><option value="archived">Archived</option><option value="trash">Trash</option></select></label>{editing.status==="scheduled"?<label>Waktu publikasi<input type="datetime-local" value={editing.scheduled_at?new Date(new Date(editing.scheduled_at).getTime()-new Date(editing.scheduled_at).getTimezoneOffset()*60000).toISOString().slice(0,16):""} onChange={e=>setEditing({...editing,scheduled_at:e.target.value?new Date(e.target.value).toISOString():null})}/></label>:null}<label>Urutan<input type="number" value={editing.sort_order} onChange={e=>setEditing({...editing,sort_order:Number(e.target.value)})}/></label></div>{editing.content_type==="profile"?<><PortfolioImageField label="Foto profil" value={String(editing.metadata.avatarUrl??"")} aspect="1:1" onChange={value=>{const metadata={...editing.metadata,avatarUrl:value};setEditing({...editing,metadata});setMetadataDraft(JSON.stringify(metadata,null,2));}}/><PortfolioImageField label="Cover website" value={String(editing.metadata.coverUrl??"")} aspect="16:9" onChange={value=>{const metadata={...editing.metadata,coverUrl:value};setEditing({...editing,metadata});setMetadataDraft(JSON.stringify(metadata,null,2));}}/><div className="cms-social-editor"><span className="cms-eyebrow">SOCIAL MEDIA LINKS</span><div className="cms-social-grid">{socialPresets.map(preset=>{const currentLinks=Array.isArray(editing.metadata.socialLinks)?(editing.metadata.socialLinks as {label?:string;url?:string}[]):[];const existing=currentLinks.find(x=>String(x.label??"").toLowerCase()===preset.label.toLowerCase());return <label key={preset.key} className="cms-social-field"><span><SocialIcon platform={preset.key} size={15}/> {preset.label}</span><input type="url" value={String(existing?.url??"")} placeholder={preset.placeholder} onChange={e=>{const url=e.target.value.trim();const others=currentLinks.filter(x=>String(x.label??"").toLowerCase()!==preset.label.toLowerCase());const nextLinks=url?[...others,{label:preset.label,url}]:others;const metadata={...editing.metadata,socialLinks:nextLinks};setEditing({...editing,metadata});setMetadataDraft(JSON.stringify(metadata,null,2));}}/></label>;})}</div></div></>:<PortfolioImageField label={editing.content_type==="project"?"Cover project":editing.content_type==="gallery"?"Gambar galeri":editing.content_type==="journal"?"Featured image":"Gambar pendukung"} value={String(editing.metadata.imageUrl??"")} aspect={editing.content_type==="gallery"?"4:5":"16:9"} onChange={value=>{const metadata={...editing.metadata,imageUrl:value};setEditing({...editing,metadata});setMetadataDraft(JSON.stringify(metadata,null,2));}}/>}<label>Metadata JSON<textarea rows={4} value={metadataDraft} onChange={e=>setMetadataDraft(e.target.value)} placeholder={editing.content_type==="profile"?'{"name":"Nama","headline":"Peran","email":"email@example.com","avatarUrl":"https://...","socialLinks":[]} ':editing.content_type==="project"?'{"type":"Web App","status":"Aktif","stack":["Next.js"],"href":"https://...","imageUrl":"https://..."}':editing.content_type==="gallery"?'{"imageUrl":"https://...","style":"gallery-blue","symbol":"✳"}':"{}"}/><small>Field tambahan sesuai jenis konten. Gunakan URL HTTPS untuk gambar. JSON harus berupa object.</small></label></div><footer><button className="cms-secondary" onClick={()=>setEditing(null)}>Batal</button><button className="cms-primary" disabled={busy||!editing.title.trim()||!editing.slug.trim()} onClick={save}><CheckCircleIcon size={17}/>{busy?"Menyimpan…":"Simpan konten"}</button></footer></section></div>:null}
 </div>;
}
