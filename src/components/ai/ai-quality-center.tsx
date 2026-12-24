"use client";

import { useEffect, useState } from "react";

type Metrics = {
  periodDays: number;
  sampleLimited: boolean;
  totals: {
    requests: number; successful: number; failed: number; successRate: number | null;
    averageLatencyMs: number | null; tokens: number; feedback: number;
    positive: number; negative: number; positiveRate: number | null;
  };
  byProvider: Array<{
    provider: string; requests: number; successful: number; failed: number;
    averageLatencyMs: number | null; tokens: number;
  }>;
};

function MetricCard({ label, value, detail }: { label: string; value: string; detail: string }) {
  return <article className="ai-quality-card"><span>{label}</span><strong>{value}</strong><small>{detail}</small></article>;
}

export function AIQualityCenter({ locale }: { locale: string }) {
  const isId = locale.toLowerCase().startsWith("id");
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/ai/evaluations", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("metrics");
        return response.json() as Promise<Metrics>;
      })
      .then((payload) => { if (active) setMetrics(payload); })
      .catch(() => { if (active) setError(isId ? "Metrik evaluasi gagal dimuat." : "Evaluation metrics could not be loaded."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [isId]);

  const number = (value: number) => value.toLocaleString(isId ? "id-ID" : "en-US");
  const duration = (value: number | null) => value === null ? "—" : value >= 1000 ? (value / 1000).toFixed(1) + " s" : value + " ms";

  return (
    <section className="ai-quality-center">
      <header className="ai-quality-heading">
        <div>
          <span className="ai-eyebrow">AI OBSERVABILITY</span>
          <h2>{isId ? "Kualitas & Evaluasi AI" : "AI Quality & Evaluation"}</h2>
          <p>{isId ? "Pantau keandalan, kecepatan, penggunaan token, dan penilaian jawaban dalam 30 hari terakhir." : "Monitor reliability, latency, token usage, and response feedback over the last 30 days."}</p>
        </div>
        <span className="ai-quality-period">{isId ? "30 hari terakhir" : "Last 30 days"}</span>
      </header>

      {loading ? <div className="ai-quality-state">{isId ? "Memuat metrik…" : "Loading metrics…"}</div> :
        error ? <div className="ai-inline-error" role="alert">{error}</div> : metrics ? (
          <>
            <div className="ai-quality-grid">
              <MetricCard label={isId ? "Total permintaan" : "Total requests"} value={number(metrics.totals.requests)} detail={isId ? "Permintaan tercatat" : "Recorded generations"} />
              <MetricCard label={isId ? "Tingkat keberhasilan" : "Success rate"} value={metrics.totals.successRate === null ? "—" : metrics.totals.successRate + "%"} detail={number(metrics.totals.failed) + (isId ? " gagal" : " failed")} />
              <MetricCard label={isId ? "Rata-rata respons" : "Average latency"} value={duration(metrics.totals.averageLatencyMs)} detail={isId ? "Respons berhasil" : "Successful responses"} />
              <MetricCard label="Token" value={number(metrics.totals.tokens)} detail={isId ? "Input + output yang tercatat" : "Recorded input + output"} />
              <MetricCard label={isId ? "Penilaian jawaban" : "Response feedback"} value={number(metrics.totals.feedback)} detail={metrics.totals.positiveRate === null ? (isId ? "Belum ada penilaian" : "No ratings yet") : metrics.totals.positiveRate + (isId ? "% positif" : "% positive")} />
            </div>

            <div className="ai-quality-section">
              <div className="ai-quality-section-heading">
                <h3>{isId ? "Performa provider" : "Provider performance"}</h3>
                <span>{isId ? "Berdasarkan penggunaan aktual" : "Based on actual usage"}</span>
              </div>
              <div className="ai-quality-provider-list">
                {metrics.byProvider.map((item) => (
                  <article className="ai-quality-provider" key={item.provider}>
                    <div className="ai-quality-provider-title">
                      <strong>{item.provider === "google" ? "Google Gemini" : item.provider === "bazaarlink" ? "BazaarLink" : "Groq"}</strong>
                      <span>{number(item.requests)} {isId ? "permintaan" : "requests"}</span>
                    </div>
                    <div className="ai-quality-bar" aria-label={isId ? "Rasio keberhasilan" : "Success ratio"}>
                      <span style={{ width: item.requests ? (item.successful / item.requests * 100) + "%" : "0%" }} />
                    </div>
                    <div className="ai-quality-provider-meta">
                      <span>{number(item.successful)} {isId ? "berhasil" : "successful"}</span>
                      <span>{number(item.failed)} {isId ? "gagal" : "failed"}</span>
                      <span>{duration(item.averageLatencyMs)}</span>
                      <span>{number(item.tokens)} tokens</span>
                    </div>
                  </article>
                ))}
              </div>
            </div>
            {metrics.sampleLimited && <p className="ai-quality-note">{isId ? "Rincian performa dihitung dari maksimal 1.000 catatan terbaru; total permintaan mencakup seluruh periode." : "Performance breakdown uses the latest 1,000 records; total requests include the full period."}</p>}
            <p className="ai-quality-note">{isId ? "Metrik teknis bukan penilaian otomatis atas kebenaran jawaban. Penilaian kualitas berasal dari feedback eksplisit pengguna." : "Technical metrics do not automatically assess answer correctness. Quality ratings come from explicit user feedback."}</p>
          </>
        ) : null}
    </section>
  );
}
