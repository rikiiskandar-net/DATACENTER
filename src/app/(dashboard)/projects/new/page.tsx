import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { PageContainer } from "@/components/content/page-container";
import { PageHeader } from "@/components/content/page-header";
import { PageSection } from "@/components/content/page-section";
import { requirePermission } from "@/lib/auth/authorization";
import { createProject } from "../actions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Projects");
  return { title: t("createTitle") + " | DATACENTER", robots: { index: false, follow: false } };
}

export default async function NewProjectPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requirePermission("projects.manage");
  const t = await getTranslations("Projects");
  const params = await searchParams;
  const errors: Record<string,string> = {
    "invalid-name":t("invalidName"), "invalid-slug":t("invalidSlug"),
    "invalid-url":t("invalidUrl"), "save-failed":t("saveFailed"),
  };
  return <PageContainer className="projects-page project-form-page">
    <PageHeader eyebrow={t("eyebrow")} title={t("createTitle")} description={t("createDescription")}
      actions={<Link className="ui-button ui-button-outline" href="/projects">{t("backToProjects")}</Link>} />
    {params.error ? <div className="project-alert project-alert-error" role="alert">{errors[params.error] ?? t("saveFailed")}</div> : null}
    <PageSection title={t("projectDetails")} description={t("createDescription")}>
      <form action={createProject}>
        <div className="project-form-grid">
          <label className="project-field"><span>{t("projectName")}</span><input name="name" maxLength={120} placeholder={t("projectNamePlaceholder")} required /></label>
          <label className="project-field"><span>{t("slug")}</span><input name="slug" maxLength={80} placeholder={t("slugPlaceholder")} /></label>
          <label className="project-field"><span>{t("projectType")}</span><select name="project_type" defaultValue="web_application">
            <option value="web_application">{t("typeWebApplication")}</option><option value="website">{t("typeWebsite")}</option><option value="api_backend">{t("typeApiBackend")}</option><option value="ai_application">{t("typeAiApplication")}</option><option value="experiment">{t("typeExperiment")}</option><option value="other">{t("typeOther")}</option>
          </select></label>
          <label className="project-field"><span>{t("accentColor")}</span><select name="accent_color" defaultValue="blue">
            <option value="blue">{t("colorBlue")}</option><option value="green">{t("colorGreen")}</option><option value="yellow">{t("colorYellow")}</option><option value="red">{t("colorRed")}</option><option value="purple">{t("colorPurple")}</option>
          </select></label>
          <label className="project-field"><span>{t("websiteUrl")}</span><input name="website_url" type="url" placeholder={t("websitePlaceholder")} /></label>
          <label className="project-field"><span>{t("repositoryUrl")}</span><input name="repository_url" type="url" placeholder={t("repositoryPlaceholder")} /></label>
          <label className="project-field project-field-full"><span>{t("descriptionLabel")}</span><textarea name="description" maxLength={2000} placeholder={t("descriptionPlaceholder")} /></label>
        </div>
        <div className="project-form-actions"><Link className="ui-button ui-button-outline ui-button-md" href="/projects">{t("cancel")}</Link><button className="ui-button ui-button-primary ui-button-md" type="submit">{t("saveProject")}</button></div>
      </form>
    </PageSection>
  </PageContainer>;
}
