import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getArticlesByTag } from "@/lib/blog/public-data";

type Props={params:Promise<{slug:string}>};
export const revalidate=300;
export async function generateMetadata({params}:Props):Promise<Metadata>{
 const {slug}=await params;const result=await getArticlesByTag(slug);
 if(!result)return {title:"Tag tidak ditemukan",robots:{index:false,follow:false}};
 return {title:`#${result.tag.name} — Blog Riki Iskandar`,alternates:{canonical:`https://rikiiskandar.my.id/blog/tag/${slug}`}};
}
export default async function BlogTagPage({params}:Props){
 const {slug}=await params;const result=await getArticlesByTag(slug);if(!result)notFound();
 return <main className="blog-main blog-archive"><Link className="blog-back" href="/blog">← Semua artikel</Link><span className="blog-eyebrow">TOPIK</span><h1>#{result.tag.name}</h1><div className="blog-archive-list">{result.articles.map(article=><Link key={article.id} href={`/blog/${article.slug}`}><small>{article.published_at?new Date(article.published_at).toLocaleDateString("id-ID"):""}</small><strong>{article.title}</strong><span>{article.excerpt}</span></Link>)}</div></main>;
}
