import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getArticlesByCategory } from "@/lib/blog/public-data";

type Props={params:Promise<{slug:string}>};
export const revalidate=300;
export async function generateMetadata({params}:Props):Promise<Metadata>{
 const {slug}=await params;const result=await getArticlesByCategory(slug);
 if(!result)return {title:"Kategori tidak ditemukan",robots:{index:false,follow:false}};
 return {title:result.category.seo_title??`${result.category.name} — Blog Riki Iskandar`,description:result.category.seo_description??result.category.description,alternates:{canonical:`https://rikiiskandar.my.id/blog/category/${slug}`}};
}
export default async function BlogCategoryPage({params}:Props){
 const {slug}=await params;const result=await getArticlesByCategory(slug);if(!result)notFound();
 return <main className="blog-main blog-archive"><Link className="blog-back" href="/blog">← Semua artikel</Link><span className="blog-eyebrow">KATEGORI</span><h1>{result.category.name}</h1><p>{result.category.description}</p><div className="blog-archive-list">{result.articles.map(article=><Link key={article.id} href={`/blog/${article.slug}`}><small>{article.published_at?new Date(article.published_at).toLocaleDateString("id-ID"):""}</small><strong>{article.title}</strong><span>{article.excerpt}</span></Link>)}</div></main>;
}
