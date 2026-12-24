import type { Metadata } from "next";
import Link from "next/link";
import { searchPublishedArticles } from "@/lib/blog/public-data";

export const metadata:Metadata={title:"Cari artikel — Blog Riki Iskandar",robots:{index:false,follow:true}};
export const revalidate=60;
export default async function BlogSearchPage({searchParams}:{searchParams:Promise<{q?:string}>}){
 const {q=""}=await searchParams;const articles=await searchPublishedArticles(q);
 return <main className="blog-main blog-archive"><span className="blog-eyebrow">PENCARIAN BLOG</span><h1>Hasil pencarian</h1><form action="/blog/search" className="blog-search-large"><input name="q" defaultValue={q} placeholder="Cari topik, teknologi, atau ide…"/><button type="submit">Cari</button></form><p>{q.trim()?articles.length+` hasil untuk “${q.trim()}”`:"Masukkan kata kunci untuk mencari artikel."}</p><div className="blog-archive-list">{articles.map(article=><Link key={article.id} href={`/blog/${article.slug}`}><small>{article.categories[0]?.name??"Artikel"}</small><strong>{article.title}</strong><span>{article.excerpt}</span></Link>)}</div></main>;
}
