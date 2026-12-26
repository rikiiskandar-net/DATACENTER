"use client";

import Link from "next/link";

export default function BlogError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="blog-main blog-error-page" role="alert">
      <span className="blog-eyebrow">BLOG SEMENTARA TIDAK TERSEDIA</span>
      <h1>Terjadi kendala saat memuat tulisan.</h1>
      <p>
        Konten belum dapat ditampilkan. Silakan coba lagi beberapa saat.
        Artikel dan data yang tersimpan tidak terpengaruh.
      </p>
      <div className="blog-error-actions">
        <button type="button" onClick={reset}>Coba lagi</button>
        <Link href="/">Kembali ke portfolio</Link>
      </div>
    </main>
  );
}
