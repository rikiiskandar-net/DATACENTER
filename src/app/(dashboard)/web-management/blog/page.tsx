import type { Metadata } from "next";
import Link from "next/link";
import { PageContainer } from "@/components/content/page-container";
import { PageHeader } from "@/components/content/page-header";
import { requirePermission } from "@/lib/auth/authorization";
import { createAdminClient } from "@/lib/supabase/admin";
import "./blog-admin.css";

export const metadata:Metadata={title:"Blog Management | DATACENTER",robots:{index:false,follow:false}};
export default async function BlogManagementPage(){
 await requirePermission("blog.read");
 const admin=createAdminClient();
 const {data:site,error:siteError}=await admin.from("managed_websites").select("id").eq("site_key","personal-portfolio").single();
 if(siteError||!site)throw new Error("Website portfolio tidak ditemukan.");
 const siteId=site.id;
 const [{data:articles},{count:published},{count:drafts},{count:scheduled},{count:categories},{count:tags}]=await Promise.all([
  admin.from("blog_articles").select("id,title,slug,status,published_at,scheduled_at,updated_at,reading_minutes").eq("website_id",siteId).order("updated_at",{ascending:false}).limit(100),
  admin.from("blog_articles").select("id",{count:"exact",head:true}).eq("website_id",siteId).eq("status","published"),
  admin.from("blog_articles").select("id",{count:"exact",head:true}).eq("website_id",siteId).eq("status","draft"),
  admin.from("blog_articles").select("id",{count:"exact",head:true}).eq("website_id",siteId).eq("status","scheduled"),
  admin.from("blog_categories").select("id",{count:"exact",head:true}).eq("website_id",siteId),
  admin.from("blog_tags").select("id",{count:"exact",head:true}).eq("website_id",siteId),
 ]);
 return <PageContainer className="blog-admin-page"><PageHeader eyebrow="WEB MANAGEMENT" title="Blog" description="Kelola artikel, kategori, tag, dan kualitas SEO blog publik." actions={<div className="blog-admin-header-actions"><Link className="ui-button ui-button-outline ui-button-md" href="/web-management/portfolio/media">Media Library</Link><Link className="ui-button ui-button-primary ui-button-md" href="/web-management/blog/new">＋ Artikel baru</Link></div>}/>
 <div className="blog-admin-stats"><article><span>Artikel</span><strong>{articles?.length??0}</strong></article><article><span>Published</span><strong>{published??0}</strong></article><article><span>Draft</span><strong>{drafts??0}</strong></article><article><span>Terjadwal</span><strong>{scheduled??0}</strong></article><article><span>Kategori</span><strong>{categories??0}</strong></article><article><span>Tag</span><strong>{tags??0}</strong></article></div>
 <section className="blog-admin-panel"><header><div><h2>Artikel</h2><p>Konten terbaru dalam blog publik.</p></div><Link href="/blog" target="_blank">Lihat blog ↗</Link></header>
 <div className="blog-admin-table-wrap"><table><thead><tr><th>Judul</th><th>Status</th><th>Waktu baca</th><th>Jadwal</th><th>Terakhir diubah</th><th></th></tr></thead><tbody>{(articles??[]).map(article=><tr key={article.id}><td><strong>{article.title}</strong><small>/blog/{article.slug}</small></td><td><span className={"blog-admin-status status-"+article.status}>{article.status}</span></td><td>{article.reading_minutes} menit</td><td>{article.scheduled_at?new Date(article.scheduled_at).toLocaleString("id-ID"):"—"}</td><td>{new Date(article.updated_at).toLocaleDateString("id-ID")}</td><td><Link href={"/web-management/blog/"+article.id}>Edit</Link></td></tr>)}</tbody></table>{!articles?.length?<div className="blog-admin-empty"><strong>Belum ada artikel</strong><p>Mulai dengan membuat artikel pertama.</p><Link href="/web-management/blog/new">Buat artikel</Link></div>:null}</div></section>
 <section className="blog-admin-seo-note"><div><span>SEO OVERVIEW</span><h2>Fondasi SEO teknis disiapkan.</h2><p>Sitemap dinamis, metadata artikel, canonical URL, JSON-LD, halaman arsip, dan robots policy dibangun dari data publik. Integrasi Google Search Console belum tersambung, sehingga klik, impresi, CTR, dan posisi pencarian tidak ditampilkan sebagai angka palsu.</p></div><Link href="/sitemap.xml" target="_blank">Buka sitemap ↗</Link></section>
 </PageContainer>;
}
