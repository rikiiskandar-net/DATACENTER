import type { Metadata } from "next";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { CloudIcon } from "@solar-icons/react/linear/cloud";
import { DatabaseIcon } from "@solar-icons/react/linear/database";
import { ServerIcon } from "@solar-icons/react/linear/server";
import { ShieldCheckIcon } from "@solar-icons/react/bold-duotone/shield-check";
import { PageContainer } from "@/components/content/page-container";
import { PageHeader } from "@/components/content/page-header";
import { PageSection } from "@/components/content/page-section";
import { requirePermission } from "@/lib/auth/authorization";
import { createAdminClient } from "@/lib/supabase/admin";
import { getVercelHealth } from "@/lib/vercel/health";
import { getSupabasePlatformHealth } from "@/lib/supabase/platform-health";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "System Health | DATACENTER",
  robots: { index: false, follow: false },
};

type SystemHealthMetrics = {
  checked_at: string;
  database: {
    name: string;
    version: string;
    size_bytes: number;
    connections: number;
    active_connections: number;
    max_connections: number;
    public_table_count: number;
    rls_enabled_tables: number;
    rls_disabled_tables: number;
    exposed_tables_without_rls: number;
  };
  storage: {
    bucket_count: number;
    object_count: number;
    used_bytes: number;
  };
};

function formatBytes(bytes: number, locale: string) {
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const unitIndex = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / (1024 ** unitIndex);
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(value)} ${units[unitIndex]}`;
}

function formatNumber(value: number, locale: string) {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(value);
}

async function loadSystemHealthMetrics() {
  const startedAt = Date.now();
  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase.rpc("get_system_health_metrics");
    if (error || !data) {
      return { metrics: null as SystemHealthMetrics | null, probeError: true, latencyMs: Date.now() - startedAt };
    }
    return { metrics: data as SystemHealthMetrics, probeError: false, latencyMs: Date.now() - startedAt };
  } catch {
    return { metrics: null as SystemHealthMetrics | null, probeError: true, latencyMs: Date.now() - startedAt };
  }
}

function StatusValue({ state, children }: { state: "healthy" | "warning" | "critical"; children: React.ReactNode }) {
  return <span className={`system-health-check-value ${state}`}>{children}</span>;
}

export default async function SystemHealthPage() {
  await requirePermission("system.read");
  const [t, locale] = await Promise.all([getTranslations("SystemHealth"), getLocale()]);
  const [{ metrics, probeError, latencyMs }, vercelHealth, supabasePlatformHealth] = await Promise.all([
    loadSystemHealthMetrics(),
    getVercelHealth(),
    getSupabasePlatformHealth(),
  ]);
  const database = metrics?.database;
  const storage = metrics?.storage;
  const databaseHealthy = Boolean(database);
  const securityHealthy = Boolean(database && database.rls_disabled_tables === 0 && database.exposed_tables_without_rls === 0);
  const overallState = !databaseHealthy || !securityHealthy ? "critical" : "healthy";
  const environment = process.env.VERCEL_ENV ?? process.env.NODE_ENV ?? t("noDeploymentContext");
  const region = process.env.VERCEL_REGION ?? t("notReported");
  const commit = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12) ?? t("notReported");
  const connectionPercent = database && database.max_connections > 0
    ? Math.min(100, Math.round((database.connections / database.max_connections) * 100))
    : 0;

  return (
    <PageContainer className="system-health-page">
      <PageHeader
        eyebrow={t("eyebrow")}
        title={t("title")}
        description={t("description")}
        actions={<Link className="ui-button ui-button-outline ui-button-md" href="/system-health">{t("refresh")}</Link>}
      />

      <section className="system-health-hero">
        <div className="system-health-hero-copy">
          <span className="system-health-kicker"><span />{t("liveSnapshot")}</span>
          <h2>{probeError ? t("metricsUnavailable") : !securityHealthy ? t("overallSecurityFailure") : t("overallTitle")}</h2>
          <p>{probeError ? t("overallFailureDescription") : !securityHealthy ? t("overallSecurityFailureDescription") : t("overallDescription")}</p>
          <div className="system-health-hero-meta">
            <span>{t("lastChecked")}: {metrics ? new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(metrics.checked_at)) : t("notReported")}</span>
            <span>{t("responseTime")}: {formatNumber(latencyMs, locale)} ms</span>
          </div>
        </div>
        <div className="system-health-hero-side">
          <span className={`system-health-state ${overallState}`}>{t(overallState)}</span>
          <span className="system-health-hero-meta">{t("coreCheck")}</span>
        </div>
      </section>

      <div className="system-health-metrics">
        <article className="system-health-metric">
          <div className="system-health-metric-top"><span>{t("databaseSize")}</span><span className="system-health-metric-icon accent-blue"><DatabaseIcon size={18} /></span></div>
          <div className="system-health-metric-value">{database ? formatBytes(database.size_bytes, locale) : "—"}</div>
          <span className="system-health-metric-note">{t("databaseSizeDetail")}</span>
        </article>
        <article className="system-health-metric">
          <div className="system-health-metric-top"><span>{t("connections")}</span><span className="system-health-metric-icon accent-green"><CloudIcon size={18} /></span></div>
          <div className="system-health-metric-value">{database ? `${formatNumber(database.connections, locale)} / ${formatNumber(database.max_connections, locale)}` : "—"}</div>
          <span className="system-health-metric-note">{database ? t("usagePercent", { percent: connectionPercent }) : t("databaseUnavailable")}</span>
          <div className="system-health-progress"><span style={{ width: `${connectionPercent}%` }} /></div>
        </article>
        <article className="system-health-metric">
          <div className="system-health-metric-top"><span>{t("storageUsed")}</span><span className="system-health-metric-icon accent-yellow"><ServerIcon size={18} /></span></div>
          <div className="system-health-metric-value">{storage ? formatBytes(storage.used_bytes, locale) : "—"}</div>
          <span className="system-health-metric-note">{storage ? `${formatNumber(storage.object_count, locale)} ${t("objects").toLowerCase()} · ${formatNumber(storage.bucket_count, locale)} ${t("buckets").toLowerCase()}` : t("quotaUnknown")}</span>
        </article>
      </div>

      <div className="system-health-grid">
        <PageSection title={t("database")} description={t("databaseDescription")}>
          <div className="system-health-checks">
            <div className="system-health-check"><span className="system-health-check-icon accent-blue"><DatabaseIcon size={17} /></span><div className="system-health-check-copy"><strong>{t("database")}</strong><span>{t("databaseVersion")}</span></div><StatusValue state={databaseHealthy ? "healthy" : "critical"}>{database ? database.version : t("databaseUnavailable")}</StatusValue></div>
            <div className="system-health-detail-grid">
              <div className="system-health-detail"><span>{t("publicTables")}</span><strong>{database ? formatNumber(database.public_table_count, locale) : "—"}</strong></div>
              <div className="system-health-detail"><span>{t("activeConnections")}</span><strong>{database ? formatNumber(database.active_connections, locale) : "—"}</strong></div>
              <div className="system-health-detail"><span>{t("rlsCoverage")}</span><strong>{database ? t("rlsTableCount", { enabled: database.rls_enabled_tables, total: database.public_table_count }) : "—"}</strong></div>
              <div className="system-health-detail"><span>{t("exposedWithoutRls")}</span><strong>{database ? formatNumber(database.exposed_tables_without_rls, locale) : "—"}</strong></div>
            </div>
          </div>
          <p className="system-health-footnote">{t("noQuotaClaim")}</p>
        </PageSection>

        <PageSection title={t("storage")} description={t("storageDescription")}>
          <div className="system-health-detail-grid">
            <div className="system-health-detail"><span>{t("storageUsed")}</span><strong>{storage ? formatBytes(storage.used_bytes, locale) : "—"}</strong></div>
            <div className="system-health-detail"><span>{t("buckets")}</span><strong>{storage ? formatNumber(storage.bucket_count, locale) : "—"}</strong></div>
            <div className="system-health-detail"><span>{t("objects")}</span><strong>{storage ? formatNumber(storage.object_count, locale) : "—"}</strong></div>
          </div>
          <p className="system-health-footnote">{t("storageUsedDetail")}</p>
        </PageSection>

        <PageSection title={t("security")} description={t("securityDescription")}>
          <div className="system-health-checks">
            <div className="system-health-check"><span className="system-health-check-icon accent-green"><ShieldCheckIcon size={17} /></span><div className="system-health-check-copy"><strong>{t("rlsEnabled")}</strong><span>{database ? t("rlsTableCount", { enabled: database.rls_enabled_tables, total: database.public_table_count }) : t("notReported")}</span></div><StatusValue state={securityHealthy ? "healthy" : "critical"}>{database ? (securityHealthy ? t("healthy") : t("critical")) : t("notReported")}</StatusValue></div>
            <div className="system-health-check"><span className="system-health-check-icon accent-green"><ShieldCheckIcon size={17} /></span><div className="system-health-check-copy"><strong>{t("noRlsExposure")}</strong><span>{securityHealthy ? t("securityPassDetail") : t("securityFailDetail")}</span></div><StatusValue state={securityHealthy ? "healthy" : "critical"}>{database ? formatNumber(database.exposed_tables_without_rls, locale) : "—"}</StatusValue></div>
          </div>
          <p className="system-health-footnote">{t("securityDescription")}</p>
        </PageSection>

        <PageSection title={t("application")} description={t("applicationDescription")}>
          <div className="system-health-checks">
            <div className="system-health-check"><span className="system-health-check-icon accent-blue"><CloudIcon size={17} /></span><div className="system-health-check-copy"><strong>{t("runtimeEnvironment")}</strong><span>{t("currentInstance")}</span></div><StatusValue state="healthy">{environment}</StatusValue></div>
            <div className="system-health-detail-grid">
              <div className="system-health-detail"><span>{t("runtimeRegion")}</span><strong>{region}</strong></div>
              <div className="system-health-detail"><span>{t("deploymentRef")}</span><strong>{commit}</strong></div>
            </div>
          </div>
        </PageSection>
      </div>

      <PageSection title={t("providerChecks")} description={t("providerChecksDescription")}>
        <div className="system-health-checks">
          <div className="system-health-check"><span className="system-health-check-icon accent-blue"><CloudIcon size={17} /></span><div className="system-health-check-copy"><strong>{t("vercelApi")}</strong><span>{vercelHealth.state === "connected" ? t("vercelConnectedDetail", { project: vercelHealth.projectName ?? "DATACENTER" }) : vercelHealth.state === "not_configured" ? t("vercelTokenMissing") : t("vercelUnavailableDetail")}</span></div><StatusValue state={vercelHealth.state === "connected" ? "healthy" : vercelHealth.state === "unavailable" ? "critical" : "warning"}>{vercelHealth.state === "connected" ? t("connected") : vercelHealth.state === "not_configured" ? t("notConfigured") : t("unavailable")}</StatusValue></div>
          {vercelHealth.latestProduction ? <div className="system-health-check"><span className="system-health-check-icon accent-green"><ServerIcon size={17} /></span><div className="system-health-check-copy"><strong>{t("latestProduction")}</strong><span>{vercelHealth.latestProduction.branch ?? t("notReported")} · {vercelHealth.latestProduction.commit ?? t("notReported")} · {vercelHealth.latestProduction.createdAt ? new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(vercelHealth.latestProduction.createdAt)) : t("notReported")}</span>{vercelHealth.latestProduction.url ? <a href={vercelHealth.latestProduction.url} target="_blank" rel="noreferrer" className="system-health-refresh">{t("openDeployment")}</a> : null}</div><StatusValue state={vercelHealth.latestProduction.state === "READY" ? "healthy" : vercelHealth.latestProduction.state === "ERROR" ? "critical" : "warning"}>{vercelHealth.latestProduction.state}</StatusValue></div> : null}
          {vercelHealth.recentProductionCount !== null ? <p className="system-health-footnote">{t("recentProductionDeployments", { count: vercelHealth.recentProductionCount })}</p> : null}
          <div className="system-health-check"><span className="system-health-check-icon accent-yellow"><ShieldCheckIcon size={17} /></span><div className="system-health-check-copy"><strong>{t("supabaseAdvisor")}</strong><span>{t("supabaseAdvisorDetail")}</span></div><StatusValue state="warning">{t("notConnected")}</StatusValue></div>
        </div>
      </PageSection>

      <PageSection title={t("supabaseDiagnostics")} description={t("supabaseDiagnosticsDescription")}>
        <div className="system-health-checks">
          <div className="system-health-check">
            <span className="system-health-check-icon accent-blue"><DatabaseIcon size={17} /></span>
            <div className="system-health-check-copy">
              <strong>{t("supabaseManagementApi")}</strong>
              <span>{supabasePlatformHealth.state === "connected" ? t("supabaseManagementConnected") : supabasePlatformHealth.state === "partial" ? t("supabaseManagementPartial") : supabasePlatformHealth.state === "not_configured" ? t("supabaseManagementMissing") : t("supabaseManagementUnavailable")}</span>
            </div>
            <StatusValue state={supabasePlatformHealth.state === "connected" ? "healthy" : supabasePlatformHealth.state === "unavailable" ? "critical" : "warning"}>
              {supabasePlatformHealth.state === "connected" ? t("connected") : supabasePlatformHealth.state === "unavailable" ? t("unavailable") : supabasePlatformHealth.state === "not_configured" ? t("notConfigured") : t("partial")}
            </StatusValue>
          </div>
          <div className="system-health-check">
            <span className="system-health-check-icon accent-green"><CloudIcon size={17} /></span>
            <div className="system-health-check-copy">
              <strong>{t("databaseTelemetry")}</strong>
              <span>{supabasePlatformHealth.metrics ? t("databaseTelemetryDetail", { samples: formatNumber(supabasePlatformHealth.metrics.sampleCount, locale), families: formatNumber(supabasePlatformHealth.metrics.familyCount, locale) }) : t("databaseTelemetryUnavailable")}</span>
              {supabasePlatformHealth.metrics?.categories.length ? <span>{t("telemetryCategories")}: {supabasePlatformHealth.metrics.categories.map((category) => t("metricCategory" + category.charAt(0).toUpperCase() + category.slice(1))).join(" · ")}</span> : null}
            </div>
            <StatusValue state={supabasePlatformHealth.metrics ? "healthy" : supabasePlatformHealth.state === "not_configured" ? "warning" : "critical"}>{supabasePlatformHealth.metrics ? t("available") : t("notReported")}</StatusValue>
          </div>

          <div className="system-health-check">
            <span className="system-health-check-icon accent-blue"><ServerIcon size={17} /></span>
            <div className="system-health-check-copy">
              <strong>{t("provisionedDisk")}</strong>
              <span>{t("provisionedDiskDetail")}</span>
            </div>
            <StatusValue state={supabasePlatformHealth.provisionedDiskGb ? "healthy" : "warning"}>
              {supabasePlatformHealth.provisionedDiskGb ? t("provisionedDiskValue", { size: supabasePlatformHealth.provisionedDiskGb }) : t("notReported")}
            </StatusValue>
          </div>
          <div className="system-health-check">
            <span className="system-health-check-icon accent-yellow"><ShieldCheckIcon size={17} /></span>
            <div className="system-health-check-copy">
              <strong>{t("advisorFindings")}</strong>
              <span>{t("advisorSummary", { critical: supabasePlatformHealth.counts.critical, warning: supabasePlatformHealth.counts.warning, info: supabasePlatformHealth.counts.info })}</span>
              <span>{t("advisorCoverage", { security: supabasePlatformHealth.securityAvailable ? t("available") : t("notReported"), performance: supabasePlatformHealth.performanceAvailable ? t("available") : t("notReported") })}</span>
            </div>
            <StatusValue state={supabasePlatformHealth.counts.critical > 0 ? "critical" : supabasePlatformHealth.counts.warning > 0 ? "warning" : supabasePlatformHealth.state === "connected" ? "healthy" : "warning"}>
              {supabasePlatformHealth.counts.critical > 0 ? t("critical") : supabasePlatformHealth.counts.warning > 0 ? t("warning") : supabasePlatformHealth.state === "connected" ? t("healthy") : t("notReported")}
            </StatusValue>
          </div>
          {supabasePlatformHealth.findings.map((finding) => (
            <div className="system-health-check" key={finding.category + "-" + finding.id}>
              <span className={"system-health-check-icon " + (finding.severity === "critical" ? "accent-red" : finding.severity === "warning" ? "accent-yellow" : "accent-blue")}><ShieldCheckIcon size={17} /></span>
              <div className="system-health-check-copy">
                <strong>{finding.title}</strong>
                <span>{finding.detail || finding.id}</span>
                <span>{finding.category === "security" ? t("security") : t("performance")}</span>
                {finding.docsUrl ? <a href={finding.docsUrl} target="_blank" rel="noreferrer" className="system-health-refresh">{t("viewGuidance")}</a> : null}
              </div>
              <StatusValue state={finding.severity === "critical" ? "critical" : finding.severity === "warning" ? "warning" : "healthy"}>{t(finding.severity)}</StatusValue>
            </div>
          ))}
          {supabasePlatformHealth.state === "not_configured" ? <p className="system-health-footnote">{t("supabaseTokenSetup")}</p> : null}
          <p className="system-health-footnote">{t("supabaseDiagnosticsReadOnly")}</p>
        </div>
      </PageSection>
    </PageContainer>
  );
}
