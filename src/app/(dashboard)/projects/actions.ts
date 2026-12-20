"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth/authorization";
import { createAdminClient } from "@/lib/supabase/admin";

const ROOT = "/projects";
const TYPES = ["web_application","website","api_backend","ai_application","experiment","other"] as const;
const STATUSES = ["active","maintenance"] as const;
const ENV_TYPES = ["development","preview","production","custom"] as const;
const ENV_STATUSES = ["active","inactive","degraded","unknown"] as const;
const PROVIDERS = ["github","vercel","supabase","custom"] as const;
const INTEGRATION_TYPES = ["repository","hosting","database","monitoring","other"] as const;
const INTEGRATION_STATUSES = ["connected","disconnected","pending","error"] as const;

function value(data: FormData, key: string) { return String(data.get(key) ?? "").trim(); }
function validUuid(input: string) { return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input); }
function slugify(input: string) {
  return input.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-").replace(/[-_]{2,}/g, "-")
    .replace(/^[-_]+|[-_]+$/g, "").slice(0, 80);
}
function validUrl(input: string) {
  if (!input) return null;
  try {
    const url = new URL(input);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString().replace(/\/$/, "") : "__invalid__";
  } catch { return "__invalid__"; }
}
async function audit(admin: ReturnType<typeof createAdminClient>, actorId: string, action: string, projectId: string, metadata: Record<string, unknown> = {}) {
  const { data: actor } = await admin.from("user_profiles").select("email").eq("id", actorId).maybeSingle();
  const { error } = await admin.from("audit_logs").insert({
    actor_id: actorId, actor_email: actor?.email ?? null, action,
    resource_type: "project", resource_id: projectId, outcome: "success", metadata,
  });
  if (error) throw new Error("The project change succeeded but its audit event could not be recorded.");
}
async function ensureProject(admin: ReturnType<typeof createAdminClient>, projectId: string) {
  if (!validUuid(projectId)) return false;
  const { data, error } = await admin.from("projects").select("id").eq("id", projectId).maybeSingle();
  return !error && Boolean(data);
}
function projectPath(id: string) { return ROOT + "/" + id; }

export async function createProject(formData: FormData) {
  const { userId } = await requirePermission("projects.manage");
  const name = value(formData, "name");
  const slug = slugify(value(formData, "slug") || name);
  const description = value(formData, "description");
  const type = value(formData, "project_type");
  const website = validUrl(value(formData, "website_url"));
  const repository = validUrl(value(formData, "repository_url"));
  const color = value(formData, "accent_color") || "blue";
  if (!name || name.length > 120) redirect(ROOT + "/new?error=invalid-name");
  if (!slug || !/^[a-z0-9]+([_-][a-z0-9]+)*$/.test(slug)) redirect(ROOT + "/new?error=invalid-slug");
  if (website === "__invalid__" || repository === "__invalid__") redirect(ROOT + "/new?error=invalid-url");
  if (!(TYPES as readonly string[]).includes(type)) redirect(ROOT + "/new?error=invalid-type");
  if (!["blue","green","yellow","red","purple"].includes(color)) redirect(ROOT + "/new?error=invalid-color");

  const admin = createAdminClient();
  const { data, error } = await admin.from("projects").insert({
    name, slug, description: description || null, project_type: type,
    status: "active", website_url: website, repository_url: repository,
    accent_color: color, created_by: userId, metadata: {},
  }).select("id").single();
  if (error || !data) redirect(ROOT + "/new?error=save-failed");
  await audit(admin, userId, "project.created", data.id, { name, slug });
  revalidatePath(ROOT);
  redirect(ROOT + "?notice=created");
}

export async function updateProject(formData: FormData) {
  const { userId } = await requirePermission("projects.manage");
  const id = value(formData, "projectId");
  const admin = createAdminClient();
  if (!await ensureProject(admin, id)) redirect(ROOT + "?error=not-found");
  const name = value(formData, "name");
  const slug = slugify(value(formData, "slug") || name);
  const description = value(formData, "description");
  const type = value(formData, "project_type");
  const status = value(formData, "status");
  const website = validUrl(value(formData, "website_url"));
  const repository = validUrl(value(formData, "repository_url"));
  const color = value(formData, "accent_color") || "blue";
  const path = projectPath(id) + "/settings";
  if (!name || name.length > 120) redirect(path + "?error=invalid-name");
  if (!slug || !/^[a-z0-9]+([_-][a-z0-9]+)*$/.test(slug)) redirect(path + "?error=invalid-slug");
  if (website === "__invalid__" || repository === "__invalid__") redirect(path + "?error=invalid-url");
  if (!(TYPES as readonly string[]).includes(type) || !(STATUSES as readonly string[]).includes(status)) redirect(path + "?error=invalid-type");
  if (!["blue","green","yellow","red","purple"].includes(color)) redirect(path + "?error=invalid-color");
  const { error } = await admin.from("projects").update({
    name, slug, description: description || null, project_type: type,
    status, archived_at: null, website_url: website, repository_url: repository,
    accent_color: color,
  }).eq("id", id);
  if (error) redirect(path + "?error=save-failed");
  await audit(admin, userId, "project.updated", id, { name, slug, status });
  revalidatePath(ROOT);
  revalidatePath(projectPath(id));
  redirect(path + "?notice=updated");
}

export async function archiveProject(formData: FormData) {
  const { userId } = await requirePermission("projects.manage");
  const id = value(formData, "projectId");
  const admin = createAdminClient();
  if (!await ensureProject(admin, id)) redirect(ROOT + "?error=not-found");
  const { error } = await admin.from("projects").update({ status: "archived", archived_at: new Date().toISOString() }).eq("id", id);
  if (error) redirect(projectPath(id) + "/settings?error=save-failed");
  await audit(admin, userId, "project.archived", id);
  revalidatePath(ROOT);
  revalidatePath(projectPath(id));
  redirect(ROOT + "?notice=archived");
}

export async function createEnvironment(formData: FormData) {
  const { userId } = await requirePermission("projects.manage");
  const id = value(formData, "projectId");
  const name = value(formData, "name");
  const slug = slugify(value(formData, "slug") || name);
  const type = value(formData, "environment_type");
  const status = value(formData, "status");
  const url = validUrl(value(formData, "deployment_url"));
  const branch = value(formData, "branch_name");
  const admin = createAdminClient();
  if (!await ensureProject(admin, id)) redirect(ROOT + "?error=not-found");
  if (!name || name.length > 80 || !slug || !(ENV_TYPES as readonly string[]).includes(type) || !(ENV_STATUSES as readonly string[]).includes(status)) redirect(projectPath(id) + "?error=invalid-environment");
  if (url === "__invalid__") redirect(projectPath(id) + "?error=invalid-url");
  const { error } = await admin.from("project_environments").insert({
    project_id: id, name, slug, environment_type: type, status,
    deployment_url: url, branch_name: branch || null, created_by: userId, metadata: {},
  });
  if (error) redirect(projectPath(id) + "?error=environment-save-failed");
  await audit(admin, userId, "project.environment.created", id, { name, type });
  revalidatePath(projectPath(id));
  redirect(projectPath(id) + "#environments");
}

export async function removeEnvironment(formData: FormData) {
  const { userId } = await requirePermission("projects.manage");
  const projectId = value(formData, "projectId");
  const itemId = value(formData, "environmentId");
  if (!validUuid(projectId) || !validUuid(itemId)) redirect(ROOT + "?error=not-found");
  const admin = createAdminClient();
  const { data: removed, error } = await admin.from("project_environments")
    .delete().eq("id", itemId).eq("project_id", projectId).select("id").maybeSingle();
  if (error || !removed) redirect(projectPath(projectId) + "?error=item-remove-failed");
  await audit(admin, userId, "project.environment.removed", projectId);
  revalidatePath(projectPath(projectId));
  redirect(projectPath(projectId) + "#environments");
}

export async function createIntegration(formData: FormData) {
  const { userId } = await requirePermission("projects.manage");
  const id = value(formData, "projectId");
  const provider = value(formData, "provider");
  const type = value(formData, "integration_type");
  const name = value(formData, "display_name");
  const url = validUrl(value(formData, "external_url"));
  const externalId = value(formData, "external_id");
  const status = value(formData, "status");
  const admin = createAdminClient();
  if (!await ensureProject(admin, id)) redirect(ROOT + "?error=not-found");
  if (!(PROVIDERS as readonly string[]).includes(provider) || !(INTEGRATION_TYPES as readonly string[]).includes(type) || !(INTEGRATION_STATUSES as readonly string[]).includes(status) || !name || name.length > 120) redirect(projectPath(id) + "?error=integration-save-failed");
  if (url === "__invalid__") redirect(projectPath(id) + "?error=invalid-url");
  const { error } = await admin.from("project_integrations").insert({
    project_id: id, provider, integration_type: type, display_name: name,
    external_id: externalId || null, external_url: url, status, created_by: userId, metadata: {},
  });
  if (error) redirect(projectPath(id) + "?error=integration-save-failed");
  await audit(admin, userId, "project.integration.created", id, { provider, type, name });
  revalidatePath(projectPath(id));
  redirect(projectPath(id) + "#integrations");
}

export async function removeIntegration(formData: FormData) {
  const { userId } = await requirePermission("projects.manage");
  const projectId = value(formData, "projectId");
  const itemId = value(formData, "integrationId");
  if (!validUuid(projectId) || !validUuid(itemId)) redirect(ROOT + "?error=not-found");
  const admin = createAdminClient();
  const { data: removed, error } = await admin.from("project_integrations")
    .delete().eq("id", itemId).eq("project_id", projectId).select("id").maybeSingle();
  if (error || !removed) redirect(projectPath(projectId) + "?error=item-remove-failed");
  await audit(admin, userId, "project.integration.removed", projectId);
  revalidatePath(projectPath(projectId));
  redirect(projectPath(projectId) + "#integrations");
}


export async function saveProjectHandoff(formData: FormData) {
  const { userId } = await requirePermission("projects.manage");
  const projectId = value(formData, "projectId");
  const title = value(formData, "title");
  const content = String(formData.get("content") ?? "");
  const changeSummary = value(formData, "changeSummary");
  const expectedVersion = Number(value(formData, "expectedVersion"));
  const path = projectPath(projectId);
  if (!validUuid(projectId) || !Number.isInteger(expectedVersion) || expectedVersion < 0) redirect(ROOT + "?error=not-found");
  if (!title || title.length > 120 || !content.trim() || content.length > 100000 || !changeSummary || changeSummary.length > 240) {
    redirect(path + "/handoff?error=invalid-document");
  }
  const admin = createAdminClient();
  if (!await ensureProject(admin, projectId)) redirect(ROOT + "?error=not-found");
  const { error } = await admin.rpc("save_project_handoff", {
    p_project_id: projectId,
    p_title: title,
    p_content: content,
    p_change_summary: changeSummary,
    p_actor_id: userId,
    p_expected_version: expectedVersion,
  });
  if (error) {
    const reason = error.message.includes("version_conflict") ? "version-conflict" : "save-failed";
    redirect(path + "/handoff?error=" + reason);
  }
  revalidatePath(path);
  revalidatePath(path + "/handoff");
  redirect(path + "/handoff?saved=1");
}

export async function restoreProjectHandoffRevision(formData: FormData) {
  const { userId } = await requirePermission("projects.manage");
  const projectId = value(formData, "projectId");
  const revisionId = value(formData, "revisionId");
  const path = projectPath(projectId) + "/handoff";
  if (!validUuid(projectId) || !/^\d+$/.test(revisionId)) redirect(ROOT + "?error=not-found");
  const admin = createAdminClient();
  if (!await ensureProject(admin, projectId)) redirect(ROOT + "?error=not-found");
  const [{ data: revision, error: revisionError }, { data: current, error: currentError }] = await Promise.all([
    admin.from("project_document_revisions").select("title,content,version").eq("id", revisionId).eq("project_id", projectId).maybeSingle(),
    admin.from("project_documents").select("version").eq("project_id", projectId).eq("document_key", "handoff").maybeSingle(),
  ]);
  if (revisionError || currentError || !revision) redirect(path + "?error=restore-failed");
  const { error } = await admin.rpc("save_project_handoff", {
    p_project_id: projectId,
    p_title: revision.title,
    p_content: revision.content,
    p_change_summary: "Restored from revision " + revision.version,
    p_actor_id: userId,
    p_expected_version: current?.version ?? 0,
  });
  if (error) {
    const reason = error.message.includes("version_conflict") ? "version-conflict" : "restore-failed";
    redirect(path + "?error=" + reason);
  }
  revalidatePath(projectPath(projectId));
  revalidatePath(path);
  redirect(path + "?restored=1");
}
