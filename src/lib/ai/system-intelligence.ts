import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { getSupabasePlatformHealth } from "@/lib/supabase/platform-health";
import { getVercelHealth } from "@/lib/vercel/health";

type SystemHealthMetrics = {
  checked_at: string;
  database: {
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

/**
 * Produces a small, read-only and secret-free snapshot for explicit AI diagnostics.
 * This is intentionally called only when a user asks DATACENTER AI to inspect system health.
 */
export async function getSystemIntelligenceSnapshot() {
  const startedAt = Date.now();
  const [databaseResult, vercel, supabase] = await Promise.all([
    (async () => {
      try {
        const admin = createAdminClient();
        const { data, error } = await admin.rpc("get_system_health_metrics");
        if (error || !data) return null;
        return data as SystemHealthMetrics;
      } catch {
        return null;
      }
    })(),
    getVercelHealth(),
    getSupabasePlatformHealth(),
  ]);

  const database = databaseResult?.database ?? null;
  const storage = databaseResult?.storage ?? null;
  const criticalFindings = supabase.counts.critical;
  const warningFindings = supabase.counts.warning;
  const securityExposure = Boolean(
    database && (database.rls_disabled_tables > 0 || database.exposed_tables_without_rls > 0),
  );

  let overall: "healthy" | "warning" | "critical" | "unknown" = "unknown";
  if (database) {
    overall = securityExposure || criticalFindings > 0
      ? "critical"
      : warningFindings > 0 || supabase.state !== "connected" || vercel.state !== "connected"
        || (vercel.latestProduction !== null && vercel.latestProduction.state !== "READY")
        ? "warning"
        : "healthy";
  }

  return {
    checkedAt: databaseResult?.checked_at ?? new Date().toISOString(),
    generatedAt: new Date().toISOString(),
    durationMs: Date.now() - startedAt,
    overall,
    database: database ? {
      version: database.version,
      sizeBytes: database.size_bytes,
      connections: database.connections,
      activeConnections: database.active_connections,
      maxConnections: database.max_connections,
      publicTables: database.public_table_count,
      rlsEnabledTables: database.rls_enabled_tables,
      rlsDisabledTables: database.rls_disabled_tables,
      exposedTablesWithoutRls: database.exposed_tables_without_rls,
    } : null,
    storage: storage ? {
      buckets: storage.bucket_count,
      objects: storage.object_count,
      usedBytes: storage.used_bytes,
    } : null,
    vercel: {
      state: vercel.state,
      projectName: vercel.projectName,
      latestProduction: vercel.latestProduction,
      recentProductionCount: vercel.recentProductionCount,
    },
    supabasePlatform: {
      state: supabase.state,
      metrics: supabase.metrics,
      provisionedDiskGb: supabase.provisionedDiskGb,
      advisor: {
        securityAvailable: supabase.securityAvailable,
        performanceAvailable: supabase.performanceAvailable,
        counts: supabase.counts,
        findings: supabase.findings.slice(0, 8).map((finding) => ({
          category: finding.category,
          severity: finding.severity,
          title: finding.title,
          detail: finding.detail.slice(0, 240),
        })),
      },
    },
  };
}
