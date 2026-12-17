import { getLocale, getTranslations } from "next-intl/server";
import { PageContainer } from "@/components/content/page-container";
import { PageHeader } from "@/components/content/page-header";
import { PageSection } from "@/components/content/page-section";
import { requirePermission, hasPermission } from "@/lib/auth/authorization";
import { createAdminClient } from "@/lib/supabase/admin";
import { restoreProjectHandoffRevision, saveProjectHandoff } from "../actions";
import Link from "next/link";

const STARTER_CONTENT = "# Project Handoff\n\n## Overview\nDescribe the purpose and users of this project.\n\n## Architecture\nDocument the verified stack, architecture, and important boundaries.\n\n## Implemented Features\n- List completed capabilities.\n\n## Current Status\nDescribe the latest verified state.\n\n## Pending Tasks\n- List the next tasks.\n\n## Known Issues and Risks\n- Record known limitations.\n\n## Technical Decisions\n- Record decisions future contributors must preserve.\n\n## Next Agent Instructions\n1. Read this document and relevant module documentation.\n2. Inspect the live repository, CI, database, and deployment before changing anything.\n3. Update this handoff after completing work.\n";

type Props = {
  params: Promise<{ projectId: string }>;
  searchParams: Promise<{ error?: string; saved?: string; restored?: string }>;
};

export default async function ProjectHandoffPage({ params, searchParams }: Props) {
  await requirePermission("projects.read");
  const [{ projectId }, query, locale] = await Promise.all([params, searchParams, getLocale()]);
  const [t, common] = await Promise.all([getTranslations("Projects"), getTranslations("Common")]);
  const canManage = await hasPermission("projects.manage");
  const admin = createAdminClient();
  const [{ data: project }, { data: document, error: documentError }, { data: revisions, error: revisionsError }] = await Promise.all([
    admin.from("projects").select("id,name,slug").eq("id", projectId).maybeSingle(),
    admin.from("project_documents").select("id,title,content,version,updated_at,updated_by").eq("project_id", projectId).eq("document_key", "handoff").maybeSingle(),
    admin.from("project_document_revisions").select("id,version,change_summary,created_at,created_by").eq("project_id", projectId).order("version", { ascending: false }).limit(20),
  ]);
  if (!project) return null;
  if (documentError || revisionsError) throw new Error("Project handoff could not be loaded.");
  const errors: Record<string,string> = {
    "invalid-document":t("handoffInvalid"),
    "save-failed":t("handoffSaveFailed"),
    "restore-failed":t("handoffRestoreFailed"),
    "version-conflict":t("handoffVersionConflict"),
  };
  const dateFormat = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" });
  const content = document?.content ?? STARTER_CONTENT;
  return <PageContainer className="projects-page">
    <PageHeader eyebrow={t("handoffEyebrow")} title={t("handoffTitle")} description={project.name + " · " + t("handoffDescription")}
      actions={<Link className="ui-button ui-button-outline ui-button-md" href={"/projects/" + projectId}>{t("backToProjects")}</Link>} />
    {query.error && errors[query.error] ? <div className="project-alert project-alert-error" role="alert">{errors[query.error]}</div> : null}
    {query.saved ? <div className="project-alert" role="status">{t("handoffSaved")}</div> : null}
    {query.restored ? <div className="project-alert" role="status">{t("handoffRestored")}</div> : null}
    <nav className="project-tabs" aria-label={t("projectDetails")}>
      <Link href={"/projects/" + projectId}>{t("overview")}</Link>
      <Link href={"/projects/" + projectId + "/settings"}>{t("settings")}</Link>
      <a href="#document" aria-current="page">{t("handoff")}</a>
      <a href="#history">{t("handoffHistory")}</a>
    </nav>
    <div className="project-handoff-layout">
      <div id="document">
        <PageSection title={t("handoffEditor")} description={t("handoffEditorDescription")}>
          {document ? <div className="project-handoff-meta"><span className="ui-badge ui-badge-outline">{t("handoffVersion")} {document.version}</span><span>{t("handoffUpdated")}: {dateFormat.format(new Date(document.updated_at))}</span></div> : <div className="project-empty"><strong>{t("handoffNoDocument")}</strong><span>{t("handoffNoDocumentDescription")}</span></div>}
          <form action={saveProjectHandoff} className="project-handoff-editor">
            <input type="hidden" name="projectId" value={projectId}/>
            <input type="hidden" name="expectedVersion" value={document?.version ?? 0}/>
            <label className="project-field"><span>{t("handoffTitleLabel")}</span><input name="title" defaultValue={document?.title ?? (project.name + " — Project Handoff")} maxLength={120} required readOnly={!canManage}/></label>
            <label className="project-field"><span>{t("handoffContentLabel")}</span><textarea name="content" defaultValue={content} maxLength={100000} rows={24} required readOnly={!canManage}/></label>
            {canManage ? <>
              <label className="project-field"><span>{t("handoffChangeSummary")}</span><input name="changeSummary" placeholder={t("handoffChangePlaceholder")} maxLength={240} required/></label>
              <div className="project-form-actions"><button className="ui-button ui-button-primary ui-button-md" type="submit">{t("handoffSave")}</button></div>
            </> : <p className="project-meta">{t("handoffReadOnly")}</p>}
          </form>
        </PageSection>
      </div>
      <div className="project-handoff-sidebar">
        <PageSection title={t("handoffHistory")} description={t("handoffHistoryDescription")}>
          {(revisions ?? []).length ? <div className="project-handoff-history">{revisions!.map((revision) => <div className="project-handoff-revision" key={revision.id}>
            <div className="project-handoff-revision-copy">
              <strong>v{revision.version} · {dateFormat.format(new Date(revision.created_at))}</strong>
              <span>{revision.change_summary}</span>
            </div>
            {canManage && revision.version !== document?.version ? <form action={restoreProjectHandoffRevision}>
              <input type="hidden" name="projectId" value={projectId}/>
              <input type="hidden" name="revisionId" value={revision.id}/>
              <button className="ui-button ui-button-outline ui-button-sm" type="submit">{t("handoffRestore")}</button>
            </form> : null}
          </div>)}</div> : <div className="project-empty"><strong>{t("handoffNoHistory")}</strong></div>}
        </PageSection>
        <div className="project-handoff-guidance"><strong>{t("handoffAgentNote")}</strong>{t("handoffAgentNoteDescription")}</div>
      </div>
    </div>
  </PageContainer>;
}
