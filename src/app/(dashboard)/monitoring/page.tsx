import type { Metadata } from "next";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { DatabaseIcon } from "@solar-icons/react/linear/database";
import { ServerIcon } from "@solar-icons/react/linear/server";
import { ClockCircleIcon } from "@solar-icons/react/linear/clock-circle";
import { PageContainer } from "@/components/content/page-container";
import { PageHeader } from "@/components/content/page-header";
import { PageSection } from "@/components/content/page-section";
import { requirePermission } from "@/lib/auth/authorization";
import { createAdminClient } from "@/lib/supabase/admin";
import styles from "./monitoring.module.css";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Monitoring History | DATACENTER",
  robots: { index: false, follow: false },
};

type Snapshot = {
  id: number;
  captured_at: string;
  status: "healthy" | "degraded" | "unavailable";
  metrics: {
    health?: {
      database?: { size_bytes?: number; connections?: number; max_connections?: number };
      storage?: { used_bytes?: number; object_count?: number; bucket_count?: number };
    };
    database_activity?: {
      transactions_committed?: number;
      transactions_rolled_back?: number;
      blocks_read?: number;
      blocks_hit?: number;
      deadlocks?: number;
      temporary_bytes?: number;
    };
  };
};

type MetricPoint = { timestamp: string; value: number };

function metric(snapshot: Snapshot, key: "databaseSize" | "connectionUtilization" | "storageUsage"): number | null {
  const health = snapshot.metrics?.health;
  if (key === "databaseSize") {
    const value = health?.database?.size_bytes;
    return typeof value === "number" && Number.isFinite(value) ? value : null;
  }
  if (key === "connectionUtilization") {
    const current = health?.database?.connections;
    const maximum = health?.database?.max_connections;
    return typeof current === "number" && typeof maximum === "number" && maximum > 0
      ? (current / maximum) * 100
      : null;
  }
  const value = health?.storage?.used_bytes;
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function formatBytes(value: number, locale: string) {
  if (value <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const index = Math.min(Math.floor(Math.log(value) / Math.log(1024)), units.length - 1);
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(value / (1024 ** index)) + " " + units[index];
}

function formatNumber(value: number, locale: string) {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(value);
}

function formatDate(value: string, locale: string) {
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function statusLabel(status: Snapshot["status"], t: (key: "healthy" | "degraded" | "unavailable") => string) {
  return status === "healthy" ? t("healthy") : status === "degraded" ? t("degraded") : t("unavailable");
}

function MetricChart({ title, description, values, format, emptyLabel, sampleLabel, id }: {
  title: string;
  description: string;
  values: MetricPoint[];
  format: (value: number) => string;
  emptyLabel: string;
  sampleLabel: (count: number) => string;
  id: string;
}) {
  const valid = values.filter((point) => Number.isFinite(point.value));
  const latest = valid.at(-1)?.value;
  const min = valid.length ? Math.min(...valid.map((point) => point.value)) : 0;
  const max = valid.length ? Math.max(...valid.map((point) => point.value)) : 0;
  const spread = Math.max(max - min, Math.abs(max) * 0.12, 1);
  const low = Math.max(0, min - spread * 0.12);
  const high = max + spread * 0.12;
  const coords = valid.map((point, index) => ({
    x: valid.length === 1 ? 360 : 12 + (index / (valid.length - 1)) * 696,
    y: 150 - ((point.value - low) / Math.max(high - low, 1)) * 124,
  }));
  const line = coords.map((point, index) => (index === 0 ? "M" : "L") + point.x.toFixed(1) + " " + point.y.toFixed(1)).join(" ");
  const area = coords.length ? line + " L " + coords.at(-1)!.x.toFixed(1) + " 158 L " + coords[0].x.toFixed(1) + " 158 Z" : "";

  return (
    <article className={styles.chartCard}>
      <div className={styles.chartHeader}>
        <div><h3>{title}</h3><p>{description}</p></div>
        <strong>{latest === undefined ? "—" : format(latest)}</strong>
      </div>
      {valid.length ? (
        <>
          <svg className={styles.chart} viewBox="0 0 720 178" role="img" aria-label={title + ": " + valid.length + " recorded samples"} preserveAspectRatio="none">
            <defs><linearGradient id={"fill-" + id} x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="var(--primary)" stopOpacity=".22" /><stop offset="100%" stopColor="var(--primary)" stopOpacity="0" /></linearGradient></defs>
            {[26, 67, 108, 158].map((y) => <line key={y} x1="0" x2="720" y1={y} y2={y} className={styles.gridLine} />)}
            <path d={area} fill={"url(#fill-" + id + ")"} />
            <path d={line} fill="none" stroke="var(--primary)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            {coords.length === 1 ? <circle cx={coords[0].x} cy={coords[0].y} r="5" fill="var(--primary)" /> : null}
          </svg>
          <div className={styles.chartAxis}><span>{format(min)}</span><span>{sampleLabel(valid.length)}</span><span>{format(max)}</span></div>
        </>
      ) : <div className={styles.chartEmpty}>{emptyLabel}</div>}
    </article>
  );
}

export default async function MonitoringPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  await requirePermission("monitoring.read");
  const [{ range }, t, locale] = await Promise.all([searchParams, getTranslations("Monitoring"), getLocale()]);
  const selectedRange = range === "24h" || range === "30d" ? range : "7d";
  const rangeMs = selectedRange === "24h" ? 24 * 60 * 60 * 1000 : selectedRange === "30d" ? 30 * 24 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000;
  let snapshots: Snapshot[] = [];
  let loadFailed = false;
  let referenceTime: number | null = null;
  try {
    const supabase = createAdminClient();
    const { data: clock, error: clockError } = await supabase.rpc("get_system_health_metrics");
    if (clockError || !clock?.checked_at) throw new Error("Monitoring clock is unavailable.");
    referenceTime = new Date(clock.checked_at).getTime();
    const since = new Date(referenceTime - rangeMs).toISOString();
    const { data, error } = await supabase
      .from("monitoring_snapshots")
      .select("id,captured_at,status,metrics")
      .gte("captured_at", since)
      .order("captured_at", { ascending: true })
      .limit(3000);
    if (error) loadFailed = true;
    else snapshots = (data ?? []) as Snapshot[];
  } catch {
    loadFailed = true;
  }

  const latest = snapshots.at(-1);
  const healthyCount = snapshots.filter((snapshot) => snapshot.status === "healthy").length;
  const sampledHealth = snapshots.length ? Math.round((healthyCount / snapshots.length) * 100) : null;
  const lastAgeMinutes = latest && referenceTime !== null ? (referenceTime - new Date(latest.captured_at).getTime()) / 60_000 : null;
  const chartValues = (key: "databaseSize" | "connectionUtilization" | "storageUsage") => snapshots
    .map((snapshot) => ({ timestamp: snapshot.captured_at, value: metric(snapshot, key) }))
    .filter((point): point is MetricPoint => point.value !== null);

  const events = snapshots.filter((snapshot, index) => {
    if (snapshot.status === "healthy") return false;
    return index === 0 || snapshots[index - 1].status !== snapshot.status;
  }).slice(-8).reverse();

  return (
    <PageContainer className="monitoring-page">
      <PageHeader
        eyebrow={t("eyebrow")}
        title={t("title")}
        description={t("description")}
        actions={
          <div className={styles.rangeControl} aria-label={t("rangeLabel")}>
            {(["24h", "7d", "30d"] as const).map((value) => (
              <Link key={value} href={"/monitoring?range=" + value} className={selectedRange === value ? styles.rangeActive : styles.rangeLink} aria-current={selectedRange === value ? "page" : undefined}>
                {t(value === "24h" ? "range24h" : value === "30d" ? "range30d" : "range7d")}
              </Link>
            ))}
          </div>
        }
      />

      {loadFailed ? <div className={styles.noticeError} role="alert">{t("loadError")}</div> : null}
      {lastAgeMinutes !== null && lastAgeMinutes > 45 ? <div className={styles.noticeWarning} role="status">{t("staleWarning")}</div> : null}

      <section className={styles.summaryGrid}>
        <article className={styles.summaryCard + " " + styles.summaryPrimary}>
          <span className={styles.summaryLabel}><ServerIcon size={16} />{t("sampledHealth")}</span>
          <strong>{sampledHealth === null ? "—" : sampledHealth + "%"}</strong>
          <span>{t("sampledHealthDetail")}</span>
        </article>
        <article className={styles.summaryCard}>
          <span className={styles.summaryLabel}><ClockCircleIcon size={16} />{t("totalSnapshots")}</span>
          <strong>{formatNumber(snapshots.length, locale)}</strong>
          <span>{t("sampleInterval")}: {t("intervalValue")}</span>
        </article>
        <article className={styles.summaryCard}>
          <span className={styles.summaryLabel}><ServerIcon size={16} />{t("latestStatus")}</span>
          <strong className={latest ? styles["status_" + latest.status] : ""}>{latest ? statusLabel(latest.status, t) : t("noSnapshot")}</strong>
          <span>{latest ? formatDate(latest.captured_at, locale) : t("notReported")}</span>
        </article>
        <article className={styles.summaryCard}>
          <span className={styles.summaryLabel}><DatabaseIcon size={16} />{t("healthySamples")}</span>
          <strong>{formatNumber(healthyCount, locale)}</strong>
          <span>{t("sampledUptime")}</span>
        </article>
      </section>

      {snapshots.length === 0 ? (
        <section className={styles.emptyState}>
          <span className={styles.emptyIcon}><ServerIcon size={25} /></span>
          <h2>{t("noHistory")}</h2>
          <p>{t("noHistoryDescription")}</p>
        </section>
      ) : (
        <div className={styles.chartGrid}>
          <MetricChart id="database-size" title={t("databaseSize")} description={t("databaseSizeDescription")} values={chartValues("databaseSize")} format={(value) => formatBytes(value, locale)} emptyLabel={t("noMetricData")} sampleLabel={(count) => t("sampleCount", { count: formatNumber(count, locale) })} />
          <MetricChart id="connections" title={t("connectionUtilization")} description={t("connectionsDescription")} values={chartValues("connectionUtilization")} format={(value) => formatNumber(value, locale) + "%"} emptyLabel={t("noMetricData")} sampleLabel={(count) => t("sampleCount", { count: formatNumber(count, locale) })} />
          <MetricChart id="storage-usage" title={t("storageUsage")} description={t("storageUsageDescription")} values={chartValues("storageUsage")} format={(value) => formatBytes(value, locale)} emptyLabel={t("noMetricData")} sampleLabel={(count) => t("sampleCount", { count: formatNumber(count, locale) })} />
        </div>
      )}

      <div className={styles.bottomGrid}>
        <PageSection title={t("incidentTimeline")} description={t("incidentTimelineDescription")}>
          {events.length ? <div className={styles.eventList}>
            {events.map((event) => <div className={styles.eventRow} key={event.id}>
              <span className={styles["eventDot_" + event.status]} />
              <div><strong>{statusLabel(event.status, t)}</strong><span>{formatDate(event.captured_at, locale)}</span></div>
              <span className={styles.eventStatus}>{t(event.status)}</span>
            </div>)}
          </div> : <div className={styles.noEvents}><strong>{t("noIncidents")}</strong><span>{t("noIncidentsDescription")}</span></div>}
        </PageSection>
        <PageSection title={t("retention")} description={t("retentionDescription")}>
          <div className={styles.retentionPanel}>
            <span className={styles.retentionIcon}><ClockCircleIcon size={20} /></span>
            <div><strong>{t("retentionValue")}</strong><span>{t("intervalValue")}</span></div>
          </div>
        </PageSection>
      </div>
    </PageContainer>
  );
}
