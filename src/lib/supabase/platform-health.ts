import "server-only";

type HealthState = "connected" | "partial" | "not_configured" | "unavailable";
type Severity = "critical" | "warning" | "info";

export type SupabaseAdvisorFinding = {
  id: string;
  title: string;
  severity: Severity;
  detail: string;
  docsUrl: string | null;
  category: "security" | "performance";
};

export type SupabasePlatformHealth = {
  state: HealthState;
  metrics: { sampleCount: number; familyCount: number; categories: string[] } | null;
  provisionedDiskGb: number | null;
  securityAvailable: boolean;
  performanceAvailable: boolean;
  findings: SupabaseAdvisorFinding[];
  counts: { critical: number; warning: number; info: number };
};

function emptyHealth(state: HealthState): SupabasePlatformHealth {
  return { state, metrics: null, provisionedDiskGb: null, securityAvailable: false, performanceAvailable: false, findings: [], counts: { critical: 0, warning: 0, info: 0 } };
}

async function managementGet(path: string, token: string): Promise<Response> {
  return fetch(`https://api.supabase.com/v1${path}`, {
    method: "GET",
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
    next: { revalidate: 60 },
    signal: AbortSignal.timeout(8_000),
  });
}

function parsePrometheusMetrics(source: string) {
  const lines = source.split("\n");
  const samples = lines.filter((line) => line.trim() && !line.startsWith("#"));
  const families = new Set<string>();
  for (const line of lines) {
    const match = line.match(/^#\s*TYPE\s+([^\s]+)\s+/);
    if (match) families.add(match[1]);
  }
  if (families.size === 0) {
    for (const line of samples) {
      const name = line.match(/^([^\s{]+)/)?.[1];
      if (name) families.add(name.replace(/_(bucket|sum|count)$/, ""));
    }
  }
  const names = [...families].join(" ").toLowerCase();
  const categories = [
    ["connections", /connection|backends/],
    ["transactions", /transaction|xact/],
    ["cache", /cache|blks_hit|blocks_hit/],
    ["locks", /lock/],
    ["wal", /wal|replication/],
    ["cpu", /cpu/],
    ["io", /disk|io_/],
    ["queries", /query|statement/],
  ].filter(([, pattern]) => (pattern as RegExp).test(names)).map(([key]) => key as string);
  return { sampleCount: samples.length, familyCount: families.size, categories };
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function extractItems(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload;
  const record = asRecord(payload);
  if (!record) return [];
  for (const key of ["advisors", "issues", "results", "data", "items"]) {
    if (Array.isArray(record[key])) return record[key] as unknown[];
  }
  return [];
}

function normalizeFinding(value: unknown, category: "security" | "performance"): SupabaseAdvisorFinding | null {
  const record = asRecord(value);
  if (!record) return null;
  const id = String(record.name ?? record.id ?? record.type ?? `${category}-finding`);
  const title = String(record.title ?? record.name ?? record.id ?? "Advisor finding");
  const rawSeverity = String(record.level ?? record.severity ?? record.status ?? "info").toLowerCase();
  const severity: Severity = /critical|fatal|error/.test(rawSeverity) ? "critical" : /warning|warn/.test(rawSeverity) ? "warning" : "info";
  const detail = String(record.detail ?? record.description ?? record.message ?? record.remediation ?? "");
  const candidateUrl = record.docs_url ?? record.remediation_url ?? record.url;
  const docsUrl = typeof candidateUrl === "string" && /^https:\/\//.test(candidateUrl) ? candidateUrl : null;
  return { id, title, severity, detail, docsUrl, category };
}

export async function getSupabasePlatformHealth(): Promise<SupabasePlatformHealth> {
  const token = process.env.SUPABASE_ACCESS_TOKEN;
  const projectRef = process.env.SUPABASE_PROJECT_REF ?? process.env.NEXT_PUBLIC_SUPABASE_URL?.match(/^https:\/\/([^.]+)\.supabase\.co/)?.[1];
  if (!token || !projectRef) return emptyHealth("not_configured");

  const encodedRef = encodeURIComponent(projectRef);
  const requests = await Promise.allSettled([
    managementGet(`/projects/${encodedRef}/analytics/endpoints/metrics`, token),
    managementGet(`/projects/${encodedRef}/advisors/security`, token),
    managementGet(`/projects/${encodedRef}/advisors/performance`, token),
    managementGet(`/projects/${encodedRef}/config/disk`, token),
  ]);

  let metrics: SupabasePlatformHealth["metrics"] = null;
  let securityAvailable = false;
  let performanceAvailable = false;
  let provisionedDiskGb: number | null = null;
  const findings: SupabaseAdvisorFinding[] = [];

  const metricsResult = requests[0];
  if (metricsResult.status === "fulfilled" && metricsResult.value.ok) {
    try { metrics = parsePrometheusMetrics(await metricsResult.value.text()); } catch { metrics = null; }
  }
  const securityResult = requests[1];
  if (securityResult.status === "fulfilled" && securityResult.value.ok) {
    try {
      findings.push(...extractItems(await securityResult.value.json()).map((item) => normalizeFinding(item, "security")).filter((item): item is SupabaseAdvisorFinding => item !== null));
      securityAvailable = true;
    } catch { securityAvailable = false; }
  }
  const performanceResult = requests[2];
  if (performanceResult.status === "fulfilled" && performanceResult.value.ok) {
    try {
      findings.push(...extractItems(await performanceResult.value.json()).map((item) => normalizeFinding(item, "performance")).filter((item): item is SupabaseAdvisorFinding => item !== null));
      performanceAvailable = true;
    } catch { performanceAvailable = false; }
  }

  const diskResult = requests[3];
  if (diskResult.status === "fulfilled" && diskResult.value.ok) {
    try {
      const diskPayload = asRecord(await diskResult.value.json());
      const attributes = asRecord(diskPayload?.attributes);
      const sizeGb = attributes?.size_gb;
      provisionedDiskGb = typeof sizeGb === "number" && Number.isFinite(sizeGb) && sizeGb > 0 ? sizeGb : null;
    } catch {
      provisionedDiskGb = null;
    }
  }

  const availableCount = Number(metrics !== null) + Number(securityAvailable) + Number(performanceAvailable) + Number(provisionedDiskGb !== null);
  const state: HealthState = availableCount === 4 ? "connected" : availableCount > 0 ? "partial" : "unavailable";
  const counts = findings.reduce((total, finding) => {
    total[finding.severity] += 1;
    return total;
  }, { critical: 0, warning: 0, info: 0 });

  return {
    state, metrics, provisionedDiskGb, securityAvailable, performanceAvailable,
    findings: findings.sort((a, b) => {
      const rank: Record<Severity, number> = { critical: 0, warning: 1, info: 2 };
      return rank[a.severity] - rank[b.severity];
    }).slice(0, 12),
    counts,
  };
}
