import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { PageContainer } from "@/components/content/page-container";
import { PageHeader } from "@/components/content/page-header";
import { PageSection } from "@/components/content/page-section";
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
  const t = await getTranslations("Audit");
  const common = await getTranslations("Common");
  const admin = createAdminClient();
  const { data, error } = await admin.from("audit_logs")
    .select("id,actor_email,action,resource_type,resource_id,outcome,metadata,created_at")
    .order("created_at", { ascending: false }).limit(500);
  if (error) throw new Error("Audit history could not be loaded.");
  const rows = (data ?? []).map((row) => ({ id: row.id, actor_email: row.actor_email, action: row.action, resource_type: row.resource_type, resource_id: row.resource_id, outcome: row.outcome, context: safeMetadata(row.metadata), created_at: row.created_at }));
  return <PageContainer className="audit-page">
    <PageHeader eyebrow={t("eyebrow")} title={t("title")} description={t("description")} actions={<Link className="ui-button ui-button-outline" href="/overview">{common("backToOverview")}</Link>} />
    <PageSection title={t("activity")} description={t("activityDescription", { count: rows.length })}><AuditLogsTable logs={rows}/></PageSection>
  </PageContainer>;
}
