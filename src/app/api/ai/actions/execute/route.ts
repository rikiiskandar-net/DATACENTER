import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { hasPermission } from "@/lib/auth/authorization";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function slugify(value: string) {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 72) || "project";
}

export async function POST(request: Request) {
  if (!await hasPermission("ai.use")) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const body = await request.json().catch(() => null);
  const proposalId = typeof body?.proposalId === "string" ? body.proposalId : "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(proposalId)) {
    return NextResponse.json({ error: "invalid_proposal" }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: claims, error: claimsError } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (claimsError || typeof userId !== "string") return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const admin = createAdminClient();
  const { data: existing, error: lookupError } = await admin.from("ai_action_proposals")
    .select("id,owner_id,action_type,payload,status,expires_at")
    .eq("id", proposalId).eq("owner_id", userId).maybeSingle();
  if (lookupError || !existing) return NextResponse.json({ error: "proposal_not_found" }, { status: 404 });
  if (existing.status !== "pending") return NextResponse.json({ error: "proposal_already_processed" }, { status: 409 });

  const now = new Date().toISOString();
  if (new Date(existing.expires_at).getTime() <= Date.now()) {
    await admin.from("ai_action_proposals").update({ status: "expired" }).eq("id", proposalId).eq("status", "pending");
    return NextResponse.json({ error: "proposal_expired" }, { status: 410 });
  }

  const permission = existing.action_type === "create_project" ? "projects.manage"
    : existing.action_type === "create_document" ? "documents.manage" : null;
  if (!permission || !await hasPermission(permission)) return NextResponse.json({ error: "action_permission_required" }, { status: 403 });

  const { data: claimed, error: claimError } = await admin.from("ai_action_proposals")
    .update({ status: "executing" })
    .eq("id", proposalId).eq("owner_id", userId).eq("status", "pending").gt("expires_at", now)
    .select("id,action_type,payload").maybeSingle();
  if (claimError || !claimed || !isRecord(claimed.payload)) {
    return NextResponse.json({ error: "proposal_already_processed" }, { status: 409 });
  }

  const payload = claimed.payload;
  const title = typeof payload.title === "string" ? payload.title.trim() : "";
  if (!title) {
    await admin.from("ai_action_proposals").update({ status: "failed" }).eq("id", proposalId);
    return NextResponse.json({ error: "invalid_proposal_payload" }, { status: 422 });
  }

  let result: { id: string; title: string; href: string; type: string } | null = null;
  if (claimed.action_type === "create_project") {
    const description = typeof payload.description === "string" ? payload.description.slice(0, 2000) : "";
    const baseSlug = slugify(title);
    const { data: existingSlug } = await admin.from("projects").select("id").eq("slug", baseSlug).maybeSingle();
    const slug = existingSlug ? `${baseSlug}-${crypto.randomUUID().slice(0, 6)}` : baseSlug;
    const { data, error } = await admin.from("projects").insert({
      name: title.slice(0, 120), slug, description: description || null,
      project_type: "web_application", status: "active", accent_color: "blue", icon: "folder",
      created_by: userId, metadata: { created_via: "ai_action_center" },
    }).select("id,name").single();
    if (!error && data) result = { id: data.id, title: data.name, href: `/projects/${data.id}`, type: "project" };
    if (error) console.error("AI project creation failed:", error.code);
  } else if (claimed.action_type === "create_document") {
    const documentBody = typeof payload.body === "string" ? payload.body.trim().slice(0, 6000) : "";
    if (documentBody.length >= 20) {
      const content = {
        type: "doc",
        content: documentBody.split(/\r?\n/).slice(0, 100).map((line) => ({
          type: "paragraph", ...(line ? { content: [{ type: "text", text: line }] } : {}),
        })),
      };
      const { data, error } = await admin.from("documents").insert({
        owner_id: userId, title: title.slice(0, 160), content, plain_text: documentBody,
      }).select("id,title").single();
      if (!error && data) result = { id: data.id, title: data.title, href: `/documents/${data.id}`, type: "document" };
      if (error) console.error("AI document creation failed:", error.code);
    }
  }

  if (!result) {
    await admin.from("ai_action_proposals").update({ status: "failed" }).eq("id", proposalId);
    return NextResponse.json({ error: "action_execution_failed" }, { status: 500 });
  }

  await admin.from("ai_action_proposals").update({
    status: "executed", result, executed_at: new Date().toISOString(),
  }).eq("id", proposalId).eq("owner_id", userId);

  const emailClaim = claims?.claims?.email;
    const actorEmail = typeof emailClaim === "string" ? emailClaim : null;
  await admin.from("audit_logs").insert({
    actor_id: userId, actor_email: actorEmail, action: `ai_action.${result.type}_created`,
    resource_type: result.type, resource_id: result.id, outcome: "success",
    metadata: { proposal_id: proposalId, via: "ai_action_center" },
  });

  if (result.type === "project") revalidatePath("/projects");
  if (result.type === "document") revalidatePath("/documents");
  return NextResponse.json({ result }, { headers: { "Cache-Control": "private, no-store" } });
}
