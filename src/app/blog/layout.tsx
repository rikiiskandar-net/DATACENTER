import type { Metadata } from "next";
import Link from "next/link";
import { getBlogCategories } from "@/lib/blog/public-data";
import "./blog.css";

export const metadata:Metadata={title:{default:"Blog",template:"%s | Riki Iskandar"},description:"Catatan tentang teknologi, AI, programming, dan produk digital."};

export default async function BlogLayout({children}:{children:React.ReactNode}){
  const categories=await getBlogCategories().catch(()=>[]);
  return <div className="public-blog">
    <header className="blog-header">
      <Link href="/" className="blog-brand" aria-label="Kembali ke portfolio">RI<span>.</span></Link>
      <nav aria-label="Navigasi blog">
        <Link href="/">Portfolio</Link>
        <Link href="/blog" aria-current="page">Blog</Link>
        <Link href="/#about">Tentang</Link>
      </nav>
      <form action="/blog/search" className="blog-search-mini"><input name="q" aria-label="Cari artikel" placeholder="Cari artikel…"/><button type="submit">Cari</button></form>
    </header>
    {categories.length>0?<div className="blog-category-strip" aria-label="Kategori artikel">{categories.map(category=><Link key={category.id} href={`/blog/category/${category.slug}`}>{category.name}</Link>)}</div>:null}
    {children}
    <footer className="blog-footer"><span>© {new Date().getFullYear()} Riki Iskandar</span><Link href="/">Kembali ke portfolio ↗</Link></footer>
  </div>;
}
