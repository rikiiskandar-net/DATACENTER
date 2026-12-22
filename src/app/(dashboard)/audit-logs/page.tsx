import type { Metadata } from "next";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { ClipboardListIcon } from "@solar-icons/react/linear/clipboard-list";
import { ShieldCheckIcon } from "@solar-icons/react/linear/shield-check";
import { UsersGroupRoundedIcon } from "@solar-icons/react/linear/users-group-rounded";
import { WarningCircleIcon } from "@solar-icons/react/linear/warning-circle";
import { CodeIcon } from "@solar-icons/react/linear/code";
import { PageContainer } from "@/components/content/page-container";
import { PageHeader } from "@/components/content/page-header";
import { PageSection } from "@/components/content/page-section";
import { MetricCard } from "@/components/content/metric-card";
import { requirePermission } from "@/lib/auth/authorization";
import { createAdminClient } from "@/lib/supabase/admin";
import { AuditLogsTable } from "./audit-logs-table";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Audit");
  return { title: `${t("title")} | DATACENTER`, robots: { index: false, follow: false } };
}

function safeMetadata(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return "";
  const allowed = ["email", "role", "reason", "role_id"];
  return Object.entries(value as Record<string, unknown>)
    .filter(([key, item]) => allowed.includes(key) && (typeof item === "string" || typeof item === "number"))
    .map(([key, item]) => key + ": " + String(item)).join(" · ");
}

export default async function AuditLogsPage() {
  await requirePermission("audit.read");
  const [t, locale] = await Promise.all([getTranslations("Audit"), getLocale()]);
  const common = await getTranslations("Common");
  const admin = createAdminClient();
  const { data, error } = await admin.from("audit_logs")
    .select("id,actor_email,action,resource_type,resource_id,outcome,metadata,created_at")
    .order("created_at", { ascending: false }).limit(500);
  if (error) throw new Error("Audit history could not be loaded.");
  const rows = (data ?? []).map((row) => ({ id: row.id, actor_email: row.actor_email, action: row.action, resource_type: row.resource_type, resource_id: row.resource_id, outcome: row.outcome, context: safeMetadata(row.metadata), created_at: row.created_at }));
  const failed = rows.filter((row) => row.outcome === "failure").length;
  const denied = rows.filter((row) => row.outcome === "denied").length;
  const securityEvents = rows.filter((row) => /(auth|login|mfa|role|permission|security|invitation|password|session)/i.test(row.action)).length;
  const actors = new Set(rows.map((row) => row.actor_email).filter(Boolean)).size;
  const metrics = [
    { label: locale === "id" ? "Event ditinjau" : "Events reviewed", value: new Intl.NumberFormat(locale).format(rows.length), note: locale === "id" ? "500 catatan terbaru maksimum" : "Up to 500 latest records", icon: <ClipboardListIcon size={18} /> },
    { label: locale === "id" ? "Gagal / ditolak" : "Failed / denied", value: new Intl.NumberFormat(locale).format(failed + denied), note: locale === "id" ? `${failed} gagal · ${denied} ditolak` : `${failed} failed · ${denied} denied`, icon: <WarningCircleIcon size={18} /> },
    { label: locale === "id" ? "Event keamanan" : "Security-related events", value: new Intl.NumberFormat(locale).format(securityEvents), note: locale === "id" ? "Berdasarkan kategori aksi" : "Based on action categories", icon: <ShieldCheckIcon size={18} /> },
    { label: locale === "id" ? "Aktor berbeda" : "Distinct actors", value: new Intl.NumberFormat(locale).format(actors), note: locale === "id" ? "Akun yang tercatat" : "Accounts represented", icon: <UsersGroupRoundedIcon size={18} /> },
  ];

  return <PageContainer className="audit-page">
    <PageHeader eyebrow={t("eyebrow")} title={t("title")} description={t("description")} actions={<Link className="ui-button ui-button-outline" href="/overview">{common("backToOverview")}</Link>} />
    <PageSection title={locale === "id" ? "Ringkasan keamanan" : "Security overview"} description={locale === "id" ? "Ringkasan dari audit log terbaru. Ini indikator operasional, bukan deteksi intrusi otomatis." : "A summary of recent audit records. These are operational indicators, not automated intrusion detection."}>
      <div className="project-metrics">{metrics.map((item) => <MetricCard key={item.label} label={item.label} value={item.value} note={item.note} icon={item.icon} />)}</div>
    </PageSection>
    <PageSection title={t("activity")} description={t("activityDescription", { count: rows.length })}><AuditLogsTable logs={rows}/></PageSection>
  </PageContainer>;
}
