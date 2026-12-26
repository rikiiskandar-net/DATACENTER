import Link from "next/link";

export function BlogPagination({
  basePath,
  page,
  totalPages,
  query,
}: {
  basePath: string;
  page: number;
  totalPages: number;
  query?: Record<string, string | undefined>;
}) {
  if (totalPages <= 1) return null;

  const href = (nextPage: number) => {
    const params = new URLSearchParams();
    if (nextPage > 1) params.set("page", String(nextPage));
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value) params.set(key, value);
    }
    const suffix = params.toString();
    return suffix ? `${basePath}?${suffix}` : basePath;
  };

  return (
    <nav className="blog-archive-pagination" aria-label="Navigasi halaman artikel">
      {page > 1 ? (
        <Link href={href(page - 1)} rel="prev">← Sebelumnya</Link>
      ) : (
        <span aria-disabled="true">← Sebelumnya</span>
      )}
      <span>Halaman {page} / {totalPages}</span>
      {page < totalPages ? (
        <Link href={href(page + 1)} rel="next">Berikutnya →</Link>
      ) : (
        <span aria-disabled="true">Berikutnya →</span>
      )}
    </nav>
  );
}
