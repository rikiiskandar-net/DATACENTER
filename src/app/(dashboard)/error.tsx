"use client";

import { useEffect } from "react";
import { PageContainer } from "@/components/content/page-container";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Dashboard route error:", error);
  }, [error]);

  return (
    <PageContainer>
      <div
        role="alert"
        className="mx-auto my-12 grid max-w-md justify-items-center gap-3 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-8 text-center shadow-[var(--shadow-sm)]"
      >
        <span className="rounded-full bg-[var(--danger-soft)] px-3 py-1 text-xs font-bold text-[var(--danger)]">
          Terjadi Kesalahan
        </span>
        <h2 className="m-0 text-lg font-bold text-[var(--foreground)]">
          Halaman gagal dimuat
        </h2>
        <p className="m-0 text-sm leading-relaxed text-[var(--muted)]">
          Terjadi gangguan saat memuat data. Silakan coba lagi beberapa saat.
        </p>
        <button
          type="button"
          onClick={reset}
          className="ui-button ui-button-primary mt-2"
        >
          Coba Lagi
        </button>
      </div>
    </PageContainer>
  );
}
