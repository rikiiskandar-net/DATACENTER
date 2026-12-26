"use client";

import { useState,useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { EditorContent,useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { listBlogMedia,saveBlogArticle } from "./actions";

type ArticleDraft={id?:string;title:string;slug:string;excerpt:string;content:Record<string,unknown>;status:string;featured?:boolean;scheduled_at?:string|null;seo_title?:string|null;seo_description?:string|null;canonical_url?:string|null;featured_image_url?:string|null;featured_image_alt?:string;categories?:{name:string}[];tags?:{name:string}[]};
const slugify=(value:string)=>value.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,70);
const slugPattern=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
type BlogMedia={id:string;file_name:string;alt_text:string;url:string};
function localDateTime(value:string){const date=new Date(value);return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16);}
export function BlogArticleEditor({initial}:{initial?:ArticleDraft}){
 const router=useRouter();const [busy,startTransition]=useTransition();const [error,setError]=useState("");
 const [title,setTitle]=useState(initial?.title??"");const [slug,setSlug]=useState(initial?.slug??"");const [slugTouched,setSlugTouched]=useState(Boolean(initial?.slug));
 const [excerpt,setExcerpt]=useState(initial?.excerpt??"");const [status,setStatus]=useState(initial?.status??"draft");const [featured,setFeatured]=useState(initial?.featured??false);const [scheduledAt,setScheduledAt]=useState(initial?.scheduled_at?localDateTime(initial.scheduled_at):"");
 const [mediaOpen,setMediaOpen]=useState(false);const [mediaLoading,setMediaLoading]=useState(false);const [mediaItems,setMediaItems]=useState<BlogMedia[]>([]);const [mediaSearch,setMediaSearch]=useState("");
 const [seoTitle,setSeoTitle]=useState(initial?.seo_title??"");const [seoDescription,setSeoDescription]=useState(initial?.seo_description??"");const [canonicalUrl,setCanonicalUrl]=useState(initial?.canonical_url??"");
 const [image,setImage]=useState(initial?.featured_image_url??"");const [imageAlt,setImageAlt]=useState(initial?.featured_image_alt??"");
 const [categories,setCategories]=useState((initial?.categories??[]).map(x=>x.name).join(", "));const [tags,setTags]=useState((initial?.tags??[]).map(x=>x.name).join(", "));
 const editor=useEditor({extensions:[StarterKit],content:initial?.content??{type:"doc",content:[{type:"paragraph"}]},immediatelyRender:false,editorProps:{attributes:{class:"blog-editor-content",spellcheck:"true","aria-label":"Isi artikel"}}});
 async function openMedia(){setMediaOpen(true);if(mediaItems.length)return;setMediaLoading(true);try{setMediaItems(await listBlogMedia());}catch(err){setError(err instanceof Error?err.message:"Media Library gagal dimuat.");}finally{setMediaLoading(false);}}
 function save(preview=false){
  if(!editor)return;setError("");
  const payload={id:initial?.id,title,slug,excerpt,content:editor.getJSON(),status,featured,scheduledAt:scheduledAt?new Date(scheduledAt).toISOString():"",seoTitle,seoDescription,canonicalUrl,featuredImageUrl:image,featuredImageAlt:imageAlt,categories:categories.split(",").map(x=>x.trim()).filter(Boolean),tags:tags.split(",").map(x=>x.trim()).filter(Boolean)};
  startTransition(async()=>{try{const savedId=await saveBlogArticle(payload);router.push(preview?"/blog/preview/"+savedId:"/web-management/blog");router.refresh();}catch(e){setError(e instanceof Error?e.message:"Artikel gagal disimpan.");}});
 }
 return <div className="blog-admin-editor">
  {error?<p className="blog-admin-error" role="alert">{error}</p>:null}
  <div className="blog-admin-editor-grid"><section className="blog-admin-editor-main">
   <label>Judul artikel<input value={title} maxLength={180} onChange={e=>{setTitle(e.target.value);if(!slugTouched)setSlug(slugify(e.target.value));}} placeholder="Tulis judul yang jelas dan menarik"/></label>
   <label>Slug URL<div className="blog-admin-slug"><span>/blog/</span><input value={slug} maxLength={70} onChange={e=>{setSlugTouched(true);setSlug(slugify(e.target.value));}} placeholder="slug-artikel"/></div><small>Huruf kecil, angka, dan tanda hubung. Maksimal 70 karakter.</small></label>
   <label>Ringkasan artikel<textarea rows={3} maxLength={320} value={excerpt} onChange={e=>setExcerpt(e.target.value)} placeholder="Ringkasan singkat untuk halaman blog dan hasil pencarian."/></label>
   <div className="blog-editor-toolbar">
    <button type="button" onClick={()=>editor?.chain().focus().toggleBold().run()} className={editor?.isActive("bold")?"active":""}><b>B</b></button>
    <button type="button" onClick={()=>editor?.chain().focus().toggleItalic().run()} className={editor?.isActive("italic")?"active":""}><i>I</i></button>
    <button type="button" onClick={()=>editor?.chain().focus().toggleHeading({level:2}).run()}>H2</button>
    <button type="button" onClick={()=>editor?.chain().focus().toggleHeading({level:3}).run()}>H3</button>
    <button type="button" onClick={()=>editor?.chain().focus().toggleBulletList().run()}>• List</button>
    <button type="button" onClick={()=>editor?.chain().focus().toggleOrderedList().run()}>1. List</button>
    <button type="button" onClick={()=>editor?.chain().focus().toggleBlockquote().run()}>Quote</button>
    <button type="button" onClick={()=>editor?.chain().focus().toggleCodeBlock().run()}>Code</button>
   </div>
   <div className="blog-editor-surface"><EditorContent editor={editor}/></div>
  </section><aside className="blog-admin-editor-side">
   <section><h3>Publikasi</h3><label>Status<select value={status} onChange={e=>setStatus(e.target.value)}><option value="draft">Draft</option><option value="published">Published sekarang</option><option value="scheduled">Jadwalkan publikasi</option><option value="archived">Archived</option></select></label>{status==="scheduled"?<label>Waktu publikasi<input type="datetime-local" value={scheduledAt}  onChange={e=>setScheduledAt(e.target.value)}/><small>Mengikuti zona waktu perangkat. Artikel akan terbit otomatis maksimal sekitar satu menit setelah jadwal.</small></label>:null}<p>Draft dan arsip tidak ditampilkan ke pengunjung atau mesin pencari.</p><label className="blog-featured-toggle"><input type="checkbox" checked={featured} onChange={event=>setFeatured(event.target.checked)}/><span><strong>Artikel pilihan</strong><small>Tandai agar artikel dapat diprioritaskan pada area unggulan di halaman Blog.</small></span></label></section>
   <section><h3>Taksonomi</h3><label>Kategori<input value={categories} onChange={e=>setCategories(e.target.value)} placeholder="AI, Programming, Technology"/></label><small>Pisahkan beberapa kategori dengan koma.</small><label>Tag<input value={tags} onChange={e=>setTags(e.target.value)} placeholder="Next.js, Supabase, Tutorial"/></label><small>Tag akan dibuat otomatis jika belum tersedia.</small></section>
   <section><h3>Gambar utama</h3><label>URL gambar<input type="url" value={image??""} onChange={e=>setImage(e.target.value)} placeholder="https://..."/></label><button type="button" className="blog-media-open" onClick={()=>void openMedia()}>Pilih dari Media Library</button><label>Alt text<input value={imageAlt} maxLength={180} onChange={e=>setImageAlt(e.target.value)} placeholder="Deskripsi gambar"/></label></section>
   <section><h3>SEO</h3><label>Canonical URL<input type="url" value={canonicalUrl??""} onChange={e=>setCanonicalUrl(e.target.value)} placeholder="https://rikiiskandar.my.id/blog/slug-artikel"/><small>Biarkan kosong untuk menggunakan URL artikel ini.</small></label><label>SEO title<input value={seoTitle??""} maxLength={70} onChange={e=>setSeoTitle(e.target.value)} placeholder={title||"Judul di mesin pencari"}/><small>{seoTitle?.length??0}/70</small></label><label>Meta description<textarea rows={3} value={seoDescription??""} maxLength={160} onChange={e=>setSeoDescription(e.target.value)} placeholder={excerpt||"Deskripsi untuk hasil pencarian"}/><small>{seoDescription?.length??0}/160</small></label></section>
   <section className="blog-seo-checklist"><h3>SEO checklist</h3><p>{title.trim().length>=20?"✓":"○"} Judul deskriptif</p><p>{excerpt.trim().length>=50?"✓":"○"} Ringkasan artikel</p><p>{slugPattern.test(slug)?"✓":"○"} Slug rapi</p><p>{seoDescription.trim().length>=70?"✓":"○"} Meta description</p><p>{image&&imageAlt.trim()?"✓":"○"} Gambar dan alt text</p><p>{(editor?.getText().trim().length??0)>=300?"✓":"○"} Konten informatif</p><small>Checklist membantu pemeriksaan editorial, bukan jaminan peringkat Google.</small></section>
  </aside></div>
  <div className="blog-admin-savebar"><Link href="/web-management/blog">Batal</Link><button type="button" className="blog-preview-open" disabled={busy||!title.trim()||!slugPattern.test(slug)||!editor||(status==="scheduled"&&!scheduledAt)} onClick={()=>save(true)}>Simpan & pratinjau</button><button type="button" disabled={busy||!title.trim()||!slugPattern.test(slug)||!editor||(status==="scheduled"&&!scheduledAt)} onClick={()=>save(false)}>{busy?"Menyimpan…":status==="scheduled"?"Simpan jadwal":status==="published"?"Simpan & publikasikan":"Simpan artikel"}</button></div>
  {mediaOpen?<div className="blog-editor-overlay" onMouseDown={e=>{if(e.target===e.currentTarget)setMediaOpen(false);}}><section className="blog-editor-dialog blog-media-dialog" role="dialog" aria-modal="true" aria-labelledby="blog-media-title"><header><div><span>PORTFOLIO ASSETS</span><h2 id="blog-media-title">Pilih gambar</h2></div><button type="button" onClick={()=>setMediaOpen(false)} aria-label="Tutup Media Library">×</button></header><input className="blog-media-search" value={mediaSearch} onChange={e=>setMediaSearch(e.target.value)} placeholder="Cari nama file…"/>{mediaLoading?<p>Memuat Media Library…</p>:<div className="blog-media-grid">{mediaItems.filter(item=>item.file_name.toLowerCase().includes(mediaSearch.toLowerCase())).map(item=><button type="button" key={item.id} className="blog-media-item" onClick={()=>{setImage(item.url);setImageAlt(item.alt_text||item.file_name);setMediaOpen(false);}}><Image src={item.url} alt={item.alt_text||item.file_name} width={320} height={220} unoptimized/><span>{item.file_name}</span></button>)}{!mediaItems.length?<p>Belum ada gambar. Unggah melalui Web Management → Portfolio → Media Library.</p>:null}</div>}</section></div>:null}
 </div>;
}
