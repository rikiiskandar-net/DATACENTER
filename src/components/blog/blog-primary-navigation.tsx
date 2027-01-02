"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function BlogPrimaryNavigation() {
  const pathname = usePathname() ?? "";
  const isBlogHome = pathname === "/blog";
  const isBlogSection = pathname.startsWith("/blog/");

  return (
    <nav aria-label="Navigasi utama">
      <Link href="/">Portfolio</Link>
      <Link href="/blog" aria-current={isBlogHome ? "page" : isBlogSection ? "location" : undefined}>Blog</Link>
      <Link href="/#about">Tentang</Link>
    </nav>
  );
}
