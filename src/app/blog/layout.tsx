import type { Metadata } from "next";
import Link from "next/link";
import { getBlogCategories, getPublishedTaxonomyCounts } from "@/lib/blog/public-data";
import "./blog.css";
import "./blog-components.css";

export const metadata: Metadata = {
  title: { default: "Blog", template: "%s | Riki Iskandar" },
  description: "Catatan tentang teknologi, AI, programming, dan produk digital.",
};

export default async function BlogLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [categories, counts] = await Promise.all([
    getBlogCategories().catch(() => []),
    getPublishedTaxonomyCounts().catch(() => []),
  ]);
  const activeCategoryIds = new Set(
    counts
      .filter((item) => item.kind === "category" && item.articles > 0)
      .map((item) => item.id),
  );
  const visibleCategories = categories.filter((category) => activeCategoryIds.has(category.id));

  return (
    <div className="public-blog">
      <header className="blog-header">
        <Link href="/" className="blog-brand" aria-label="Kembali ke portfolio">
          RI<span>.</span>
        </Link>
        <nav aria-label="Navigasi blog">
          <Link href="/">Portfolio</Link>
          <Link href="/blog" aria-current="page">Blog</Link>
          <Link href="/#about">Tentang</Link>
        </nav>
        <form action="/blog/search" className="blog-search-mini" role="search">
          <input name="q" aria-label="Cari artikel" placeholder="Cari artikel…" maxLength={80} />
          <button type="submit">Cari</button>
        </form>
      </header>

      {visibleCategories.length > 0 ? (
        <nav className="blog-category-strip" aria-label="Jelajahi kategori artikel">
          {visibleCategories.map((category) => (
            <Link key={category.id} href={`/blog/category/${category.slug}`}>
              {category.name}
            </Link>
          ))}
        </nav>
      ) : null}

      {children}

      <footer className="blog-footer">
        <span>© {new Date().getFullYear()} Riki Iskandar</span>
        <div className="blog-footer-links">
          <Link href="/rss.xml">RSS Feed</Link>
          <Link href="/blog/archive">Arsip artikel</Link>
          <Link href="/">Kembali ke portfolio ↗</Link>
        </div>
      </footer>
    </div>
  );
}
