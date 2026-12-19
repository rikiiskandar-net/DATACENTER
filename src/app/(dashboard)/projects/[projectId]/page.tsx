import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { PageContainer } from "@/components/content/page-container";
import { PageHeader } from "@/components/content/page-header";
import { PageSection } from "@/components/content/page-section";
import { requirePermission, hasPermission } from "@/lib/auth/authorization";
import { createAdminClient } from "@/lib/supabase/admin";
import { createEnvironment, createIntegration, removeEnvironment, removeIntegration } from "../actions";

export async function generateMetadata({ params }: { params: Promise<{ projectId: string }> }): Promise<Metadata> {
  await requirePermission("projects.read");
  const { projectId } = await params;
  const admin = createAdminClient();
  const { data } = await admin.from("projects").select("name").eq("id", projectId).maybeSingle();
  return { title: (data?.name ?? "Project") + " | DATACENTER", robots: { index: false, follow: false } };
}

export default async function ProjectDetailPage({ params, searchParams }: { params: Promise<{ projectId: string }>; searchParams: Promise<{ error?: string }> }) {
  await requirePermission("projects.read");
  const [{ projectId }, query] = await Promise.all([params, searchParams]);
  const [t, common] = await Promise.all([getTranslations("Projects"), getTranslations("Common")]);
  const canManage = await hasPermission("projects.manage");
  const admin = createAdminClient();
  const [{ data: project }, { data: environments, error: envError }, { data: integrations, error: integrationError }, { data: activity, error: activityError }] = await Promise.all([
    admin.from("projects").select("id,name,slug,description,project_type,status,website_url,repository_url,accent_color,created_at,updated_at").eq("id", projectId).maybeSingle(),
    admin.from("project_environments").select("*").eq("project_id", projectId).order("environment_type").order("name"),
    admin.from("project_integrations").select("*").eq("project_id", projectId).order("created_at", { ascending: false }),
    admin.from("audit_logs").select("id,action,outcome,created_at,actor_email").eq("resource_type", "project").eq("resource_id", projectId).order("created_at", { ascending: false }).limit(30),
  ]);
  if (!project) notFound();
  if (envError || integrationError || activityError) throw new Error("Project details could not be loaded.");
  const errors: Record<string,string> = {
    "invalid-environment":t("invalidEnvironment"), "invalid-url":t("invalidUrl"),
    "environment-save-failed":t("environmentSaveFailed"), "integration-save-failed":t("integrationSaveFailed"),
    "item-remove-failed":t("itemRemoveFailed"),
  };
  const typeLabels: Record<string,string> = { web_application:t("typeWebApplication"), website:t("typeWebsite"), api_backend:t("typeApiBackend"), ai_application:t("typeAiApplication"), experiment:t("typeExperiment"), other:t("typeOther") };
  const envTypeLabels: Record<string,string> = { development:t("typeDevelopment"), preview:t("typePreview"), production:t("typeProduction"), custom:t("typeCustom") };
  const envStatusLabels: Record<string,string> = { active:t("environmentActive"), inactive:t("environmentInactive"), degraded:t("environmentDegraded"), unknown:t("environmentUnknown") };
  const providerLabels: Record<string,string> = { github:t("providerGithub"), vercel:t("providerVercel"), supabase:t("providerSupabase"), custom:t("providerCustom") };
  const integrationTypeLabels: Record<string,string> = { repository:t("integrationRepository"), hosting:t("integrationHosting"), database:t("integrationDatabase"), monitoring:t("integrationMonitoring"), other:t("integrationOther") };
  const connectionLabels: Record<string,string> = { connected:t("connectionConnected"), disconnected:t("connectionDisconnected"), pending:t("connectionPending"), error:t("connectionError") };
  const statusLabel = project.status === "active" ? t("statusActive") : project.status === "maintenance" ? t("statusMaintenance") : t("statusArchived");
  return <PageContainer className="projects-page project-detail-page">
    <PageHeader eyebrow={t("eyebrow")} title={project.name} description={project.description || t("projectDetails")}
      actions={<><Link className="ui-button ui-button-outline ui-button-md" href="/projects">{t("backToProjects")}</Link>{canManage ? <Link className="ui-button ui-button-primary ui-button-md" href={"/projects/" + projectId + "/settings"}>{t("settings")}</Link> : null}</>} />
    {query.error && errors[query.error] ? <div className="project-alert project-alert-error" role="alert">{errors[query.error]}</div> : null}
    <nav className="project-tabs" aria-label={t("projectDetails")}>
      <a href="#overview" aria-current="page">{t("overview")}</a><a href="#repository">{t("repository")}</a><a href="#deployments">{t("deployments")}</a><a href="#environments">{t("environments")}</a><a href="#infrastructure">{t("infrastructure")}</a><a href="#activity">{t("activity")}</a><Link href={"/projects/" + projectId + "/handoff"}>{t("handoff")}</Link><Link href={"/projects/" + projectId + "/settings"}>{t("settings")}</Link>
    </nav>
    <div id="overview" className="project-detail-grid">
      <PageSection title={t("projectSummary")} description={t("projectDetails")}>
        <div className="project-detail-list">
          <div className="project-detail-row"><span>{t("slug")}</span><strong>{project.slug}</strong></div>
          <div className="project-detail-row"><span>{t("projectType")}</span><strong>{typeLabels[project.project_type] ?? t("typeOther")}</strong></div>
          <div className="project-detail-row"><span>{common("status")}</span><strong>{statusLabel}</strong></div>
          <div className="project-detail-row"><span>{t("websiteUrl")}</span>{project.website_url ? <a href={project.website_url} target="_blank" rel="noreferrer">{t("openWebsite")}</a> : <strong>{t("noWebsite")}</strong>}</div>
          <div className="project-detail-row"><span>{t("repositoryUrl")}</span>{project.repository_url ? <a href={project.repository_url} target="_blank" rel="noreferrer">{t("openRepository")}</a> : <strong>{t("noRepository")}</strong>}</div>
          <div className="project-detail-row"><span>{common("created")}</span><strong>{new Date(project.created_at).toLocaleDateString()}</strong></div>
        </div>
      </PageSection>
      <PageSection title={t("infrastructure")} description={t("integrationsDescription")}>
        <div className="project-detail-list">
          <div className="project-detail-row"><span>{t("environments")}</span><strong>{environments?.length ?? 0}</strong></div>
          <div className="project-detail-row"><span>{t("integrationCount")}</span><strong>{integrations?.length ?? 0}</strong></div>
          <div className="project-detail-row"><span>{t("activityCount")}</span><strong>{activity?.length ?? 0}</strong></div>
        </div>
      </PageSection>
    </div>
    <div id="repository"><PageSection title={t("repository")} description={t("integrationsDescription")}>
      {project.repository_url ? <a className="ui-button ui-button-outline ui-button-sm" href={project.repository_url} target="_blank" rel="noreferrer">{t("openRepository")}</a> : <div className="project-empty"><strong>{t("noRepository")}</strong><span>{t("noIntegrationsDescription")}</span></div>}
    </PageSection></div>
    <div id="environments"><PageSection title={t("environments")} description={t("environmentsDescription")}>
      {canManage ? <form action={createEnvironment} className="project-inline-form">
        <input type="hidden" name="projectId" value={projectId}/>
        <label className="project-field"><span>{t("environmentName")}</span><input name="name" placeholder={t("environmentNamePlaceholder")} required maxLength={80}/></label>
        <label className="project-field"><span>{t("environmentSlug")}</span><input name="slug" placeholder={t("environmentSlugPlaceholder")} maxLength={80}/></label>
        <label className="project-field"><span>{t("environmentType")}</span><select name="environment_type" defaultValue="production"><option value="development">{t("typeDevelopment")}</option><option value="preview">{t("typePreview")}</option><option value="production">{t("typeProduction")}</option><option value="custom">{t("typeCustom")}</option></select></label>
        <label className="project-field"><span>{t("environmentStatus")}</span><select name="status" defaultValue="active"><option value="active">{t("environmentActive")}</option><option value="inactive">{t("environmentInactive")}</option><option value="degraded">{t("environmentDegraded")}</option><option value="unknown">{t("environmentUnknown")}</option></select></label>
        <label className="project-field"><span>{t("deploymentUrl")}</span><input name="deployment_url" type="url" placeholder="https://app.example.com"/></label>
        <label className="project-field"><span>{t("branchName")}</span><input name="branch_name" placeholder={t("branchPlaceholder")}/></label>
        <div className="project-form-actions"><button className="ui-button ui-button-primary ui-button-sm" type="submit">{t("addEnvironment")}</button></div>
      </form> : null}
      {(environments ?? []).length ? <div className="project-resource-list">{environments!.map((env) => <div className="project-resource" key={env.id}>
        <div className="project-resource-copy"><strong>{env.name} <span className="ui-badge ui-badge-outline">{envTypeLabels[env.environment_type] ?? env.environment_type}</span></strong><span>{env.deployment_url || "—"}{env.branch_name ? " · " + env.branch_name : ""}</span><span>{envStatusLabels[env.status] ?? env.status}</span></div>
        <div className="project-resource-actions">{env.deployment_url ? <a className="ui-button ui-button-outline ui-button-sm" href={env.deployment_url} target="_blank" rel="noreferrer">{t("open")}</a> : null}{canManage ? <form action={removeEnvironment}><input type="hidden" name="projectId" value={projectId}/><input type="hidden" name="environmentId" value={env.id}/><button className="ui-button ui-button-ghost ui-button-sm" type="submit">{t("deleteEnvironment")}</button></form> : null}</div>
      </div>)}</div> : <div className="project-empty"><strong>{t("noEnvironments")}</strong><span>{t("noEnvironmentsDescription")}</span></div>}
    </PageSection></div>
    <div id="infrastructure"><PageSection title={t("infrastructure")} description={t("integrationsDescription")}>
      {canManage ? <form action={createIntegration} className="project-inline-form">
        <input type="hidden" name="projectId" value={projectId}/>
        <label className="project-field"><span>{t("provider")}</span><select name="provider" defaultValue="github"><option value="github">{t("providerGithub")}</option><option value="vercel">{t("providerVercel")}</option><option value="supabase">{t("providerSupabase")}</option><option value="custom">{t("providerCustom")}</option></select></label>
        <label className="project-field"><span>{t("integrationType")}</span><select name="integration_type" defaultValue="repository"><option value="repository">{t("integrationRepository")}</option><option value="hosting">{t("integrationHosting")}</option><option value="database">{t("integrationDatabase")}</option><option value="monitoring">{t("integrationMonitoring")}</option><option value="other">{t("integrationOther")}</option></select></label>
        <label className="project-field"><span>{t("displayName")}</span><input name="display_name" placeholder={t("displayNamePlaceholder")} required maxLength={120}/></label>
        <label className="project-field"><span>{t("externalUrl")}</span><input name="external_url" type="url" placeholder="https://…"/></label>
        <label className="project-field"><span>{t("externalId")}</span><input name="external_id"/></label>
        <label className="project-field"><span>{t("integrationStatus")}</span><select name="status" defaultValue="pending"><option value="connected">{t("connectionConnected")}</option><option value="disconnected">{t("connectionDisconnected")}</option><option value="pending">{t("connectionPending")}</option><option value="error">{t("connectionError")}</option></select></label>
        <div className="project-form-actions"><button className="ui-button ui-button-primary ui-button-sm" type="submit">{t("addIntegration")}</button></div>
      </form> : null}
      {(integrations ?? []).length ? <div className="project-resource-list">{integrations!.map((item) => <div className="project-resource" key={item.id}>
        <div className="project-resource-copy"><strong>{item.display_name} <span className="ui-badge ui-badge-outline">{providerLabels[item.provider] ?? item.provider}</span></strong><span>{integrationTypeLabels[item.integration_type] ?? item.integration_type} · {connectionLabels[item.status] ?? item.status}</span><span>{item.external_url || item.external_id || "—"}</span></div>
        <div className="project-resource-actions">{item.external_url ? <a className="ui-button ui-button-outline ui-button-sm" href={item.external_url} target="_blank" rel="noreferrer">{t("open")}</a> : null}{canManage ? <form action={removeIntegration}><input type="hidden" name="projectId" value={projectId}/><input type="hidden" name="integrationId" value={item.id}/><button className="ui-button ui-button-ghost ui-button-sm" type="submit">{t("deleteIntegration")}</button></form> : null}</div>
      </div>)}</div> : <div className="project-empty"><strong>{t("noIntegrations")}</strong><span>{t("noIntegrationsDescription")}</span></div>}
    </PageSection></div>
    <div id="deployments"><PageSection title={t("deploymentHistory")} description={t("deploymentHistoryDescription")}><div className="project-empty"><strong>{t("noDeploymentEvents")}</strong><span>{t("noDeploymentEventsDescription")}</span></div></PageSection></div>
    <div id="activity"><PageSection title={t("activity")} description={t("activityDescription")}>
      {(activity ?? []).length ? <div>{activity!.map((event) => <div className="project-activity-item" key={event.id}><strong>{event.action}</strong><span>{event.actor_email || "System"} · {new Date(event.created_at).toLocaleString()}</span></div>)}</div> : <div className="project-empty"><strong>{t("noActivity")}</strong></div>}
    </PageSection></div>
  </PageContainer>;
}
