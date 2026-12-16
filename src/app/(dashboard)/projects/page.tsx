import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { PageContainer } from "@/components/content/page-container";
import { PageHeader } from "@/components/content/page-header";
import { PageSection } from "@/components/content/page-section";
import { MetricCard } from "@/components/content/metric-card";
import { hasPermission, requirePermission } from "@/lib/auth/authorization";
import { createAdminClient } from "@/lib/supabase/admin";
import { ProjectsTable, type ProjectRow } from "./projects-table";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Projects");
  return { title: t("title") + " | DATACENTER", robots: { index: false, follow: false } };
}

export default async function ProjectsPage({ searchParams }: { searchParams: Promise<{ notice?: string; error?: string }> }) {
  await requirePermission("projects.read");
  const [t, common] = await Promise.all([getTranslations("Projects"), getTranslations("Common")]);
  const canManage = await hasPermission("projects.manage");
  const params = await searchParams;
  const admin = createAdminClient();
  const [{ data, error }, { data: environments, error: envError }] = await Promise.all([
    admin.from("projects").select("id,name,slug,description,project_type,status,website_url,repository_url,accent_color,created_at,updated_at").order("updated_at", { ascending: false }).limit(500),
    admin.from("project_environments").select("id,project_id"),
  ]);
  if (error || envError) throw new Error("Project registry could not be loaded.");
  const projects = (data ?? []) as ProjectRow[];
  const rows = projects.map((project) => ({
    ...project,
    environment_count: (environments ?? []).filter((item) => item.project_id === project.id).length,
  }));
  const active = projects.filter((project) => project.status === "active").length;
  const maintenance = projects.filter((project) => project.status === "maintenance").length;
  const archived = projects.filter((project) => project.status === "archived").length;
  const notices: Record<string,string> = { created:t("createdNotice"), updated:t("updatedNotice"), archived:t("archivedNotice") };
  const errors: Record<string,string> = { "not-found":t("notFound"), "save-failed":t("saveFailed") };
  return <PageContainer className="projects-page">
    <PageHeader eyebrow={t("eyebrow")} title={t("title")} description={t("description")}
      actions={canManage ? <Link className="ui-button ui-button-primary ui-button-md" href="/projects/new">+ {t("createProject")}</Link> : null} />
    {params.notice && notices[params.notice] ? <div className="project-alert" role="status">{notices[params.notice]}</div> : null}
    {params.error && errors[params.error] ? <div className="project-alert project-alert-error" role="alert">{errors[params.error]}</div> : null}
    <div className="project-metrics">
      <MetricCard label={t("totalProjects")} value={String(projects.length)} note={t("registry")} icon={<span>01</span>} />
      <MetricCard label={t("activeProjects")} value={String(active)} note={t("statusActive")} icon={<span className="text-accent-green">02</span>} />
      <MetricCard label={t("maintenanceProjects")} value={String(maintenance)} note={t("statusMaintenance")} icon={<span className="text-accent-yellow">03</span>} />
      <MetricCard label={t("archivedProjects")} value={String(archived)} note={t("statusArchived")} icon={<span>04</span>} />
    </div>
    <PageSection title={t("registry")} description={t("registryDescription")}>
      {rows.length ? <ProjectsTable projects={rows} /> : <div className="project-empty">
        <strong>{t("noProjects")}</strong><span>{t("noProjectsDescription")}</span>
        {canManage ? <Link className="ui-button ui-button-primary ui-button-sm" href="/projects/new">{t("createProject")}</Link> : null}
      </div>}
    </PageSection>
  </PageContainer>;
}
