import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { PageContainer } from "@/components/content/page-container";
import { PageHeader } from "@/components/content/page-header";
import { PageSection } from "@/components/content/page-section";
import { requirePermission } from "@/lib/auth/authorization";
import { createAdminClient } from "@/lib/supabase/admin";
import { archiveProject, updateProject } from "../../actions";

export async function generateMetadata({ params }: { params: Promise<{ projectId: string }> }): Promise<Metadata> {
  const { projectId } = await params;
  const admin = createAdminClient();
  const { data } = await admin.from("projects").select("name").eq("id", projectId).maybeSingle();
  return { title: (data?.name ?? "Project") + " — Settings | DATACENTER", robots: { index: false, follow: false } };
}

export default async function ProjectSettingsPage({ params, searchParams }: { params: Promise<{ projectId: string }>; searchParams: Promise<{ error?: string; notice?: string }> }) {
  await requirePermission("projects.manage");
  const [{ projectId }, query] = await Promise.all([params, searchParams]);
  const t = await getTranslations("Projects");
  const admin = createAdminClient();
  const { data: project, error } = await admin.from("projects").select("*").eq("id", projectId).maybeSingle();
  if (error) throw new Error("Project settings could not be loaded.");
  if (!project) notFound();
  const errors: Record<string,string> = { "invalid-name":t("invalidName"), "invalid-slug":t("invalidSlug"), "invalid-url":t("invalidUrl"), "save-failed":t("saveFailed") };
  return <PageContainer className="projects-page project-form-page">
    <PageHeader eyebrow={t("projectSettings")} title={t("editProject")} description={t("editDescription")}
      actions={<Link className="ui-button ui-button-outline" href={"/projects/" + projectId}>{t("backToProjects")}</Link>} />
    {query.error ? <div className="project-alert project-alert-error" role="alert">{errors[query.error] ?? t("saveFailed")}</div> : null}
    {query.notice ? <div className="project-alert" role="status">{t("updatedNotice")}</div> : null}
    <PageSection title={t("projectDetails")} description={t("editDescription")}>
      <form action={updateProject}>
        <input type="hidden" name="projectId" value={projectId}/>
        <div className="project-form-grid">
          <label className="project-field"><span>{t("projectName")}</span><input name="name" defaultValue={project.name} required maxLength={120}/></label>
          <label className="project-field"><span>{t("slug")}</span><input name="slug" defaultValue={project.slug} required maxLength={80}/></label>
          <label className="project-field"><span>{t("projectType")}</span><select name="project_type" defaultValue={project.project_type}>
            <option value="web_application">{t("typeWebApplication")}</option><option value="website">{t("typeWebsite")}</option><option value="api_backend">{t("typeApiBackend")}</option><option value="ai_application">{t("typeAiApplication")}</option><option value="experiment">{t("typeExperiment")}</option><option value="other">{t("typeOther")}</option>
          </select></label>
          <label className="project-field"><span>{t("status")}</span><select name="status" defaultValue={project.status==="archived"?"active":project.status}><option value="active">{t("statusActive")}</option><option value="maintenance">{t("statusMaintenance")}</option></select></label>
          <label className="project-field"><span>{t("websiteUrl")}</span><input name="website_url" type="url" defaultValue={project.website_url ?? ""}/></label>
          <label className="project-field"><span>{t("repositoryUrl")}</span><input name="repository_url" type="url" defaultValue={project.repository_url ?? ""}/></label>
          <label className="project-field"><span>{t("accentColor")}</span><select name="accent_color" defaultValue={project.accent_color}><option value="blue">{t("colorBlue")}</option><option value="green">{t("colorGreen")}</option><option value="yellow">{t("colorYellow")}</option><option value="red">{t("colorRed")}</option><option value="purple">{t("colorPurple")}</option></select></label>
          <label className="project-field project-field-full"><span>{t("descriptionLabel")}</span><textarea name="description" defaultValue={project.description ?? ""} maxLength={2000}/></label>
        </div>
        <div className="project-form-actions"><button className="ui-button ui-button-primary ui-button-md" type="submit">{t("updateProject")}</button></div>
      </form>
    </PageSection>
    {project.status !== "archived" ? <div className="project-archive-panel"><strong>{t("archiveProject")}</strong><p>{t("archiveWarning")}</p><form action={archiveProject}><input type="hidden" name="projectId" value={projectId}/><button className="ui-button ui-button-danger ui-button-sm" type="submit">{t("archiveProject")}</button></form></div> : null}
  </PageContainer>;
}
