"use client";

import { useEffect } from "react";

export default function PortfolioError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Portfolio route error:", error);
  }, [error]);

  return (
    <main className="grid min-h-screen place-items-center bg-[#f5f5f7] p-6 text-[#1d1d1f]">
      <div
        role="alert"
        className="grid max-w-md justify-items-center gap-3 rounded-[20px] border border-[#e5e5ea] bg-white p-8 text-center shadow-sm"
      >
        <span className="rounded-full bg-[#fce8e6] px-3 py-1 text-xs font-bold text-[#d93025]">
          Gangguan Sementara
        </span>
        <h1 className="m-0 text-xl font-bold">Portfolio tidak dapat dimuat</h1>
        <p className="m-0 text-sm leading-relaxed text-[#6e6e73]">
          Terjadi kendala saat mengambil data halaman. Silakan muat ulang.
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-2 rounded-xl bg-[#007aff] px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
        >
          Coba Lagi
        </button>
      </div>
    </main>
  );
}
