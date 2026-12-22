import { generateText, Output } from "ai";
import { NextResponse } from "next/server";
import { hasPermission } from "@/lib/auth/authorization";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAIModel } from "@/lib/ai/provider";

export const runtime = "nodejs";
export const maxDuration = 30;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export async function POST(request: Request) {
  if (!await hasPermission("ai.use")) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const body = await request.json().catch(() => null);
  const prompt = typeof body?.prompt === "string" ? body.prompt.trim().slice(0, 3000) : "";
  if (prompt.length < 8) return NextResponse.json({ error: "prompt_too_short" }, { status: 400 });

  const [canCreateProject, canCreateDocument] = await Promise.all([
    hasPermission("projects.manage"), hasPermission("documents.manage"),
  ]);
  if (!canCreateProject && !canCreateDocument) return NextResponse.json({ error: "no_action_permission" }, { status: 403 });

  const provider = getAIModel();
  if (!provider) return NextResponse.json({ error: "provider_not_configured" }, { status: 503 });

  const supabase = await createClient();
  const { data: claims, error: claimsError } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (claimsError || typeof userId !== "string") return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const admin = createAdminClient();
  const hourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { count, error: usageError } = await admin.from("ai_action_proposals")
    .select("id", { count: "exact", head: true }).eq("owner_id", userId).gte("created_at", hourAgo);
  if (usageError) return NextResponse.json({ error: "usage_check_failed" }, { status: 503 });
  if ((count ?? 0) >= 10) return NextResponse.json({ error: "proposal_rate_limit" }, { status: 429 });

  try {
    const generated = await generateText({
      model: provider.model,
      output: Output.json(),
      prompt: [
        "You are the proposal planner for DATACENTER's controlled AI Action Center.",
        "Convert the user's request into exactly one supported creation proposal.",
        "Return a JSON object with fields: action_type, title, description, body.",
        "action_type must be create_project, create_document, or unsupported.",
        "For create_project: provide a concise title and useful description; body must be an empty string.",
        "For create_document: provide a concise title and complete document body; description may be empty.",
        "Never propose updates, deletes, role changes, secrets, credentials, deployments, or database operations.",
        "If the request is not clearly asking to create a project or document, use unsupported.",
        "Use the language of the user's request. Return JSON only.",
        "User request:", prompt,
      ].join("\n"),
      temperature: 0.2,
      maxOutputTokens: 900,
      timeout: { totalMs: 25_000, firstChunkMs: 20_000 },
      maxRetries: 0,
      abortSignal: request.signal,
    });

    const raw = generated.output;
    if (!isRecord(raw)) return NextResponse.json({ error: "invalid_ai_proposal" }, { status: 502 });
    const actionType = raw.action_type;
    const title = typeof raw.title === "string" ? raw.title.trim() : "";
    const description = typeof raw.description === "string" ? raw.description.trim() : "";
    const documentBody = typeof raw.body === "string" ? raw.body.trim() : "";

    let payload: Record<string, string>;
    if (actionType === "create_project" && canCreateProject && title.length > 0 && title.length <= 120 && description.length <= 2000) {
      payload = { title, description };
    } else if (actionType === "create_document" && canCreateDocument && title.length > 0 && title.length <= 160 && documentBody.length >= 20 && documentBody.length <= 6000) {
      payload = { title, body: documentBody };
    } else if (actionType === "create_project" || actionType === "create_document") {
      return NextResponse.json({ error: "action_permission_or_content_invalid" }, { status: 403 });
    } else {
      return NextResponse.json({ error: "unsupported_action" }, { status: 422 });
    }

    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    const { data: proposal, error } = await admin.from("ai_action_proposals").insert({
      owner_id: userId, action_type: actionType, payload, status: "pending", expires_at: expiresAt,
    }).select("id,action_type,payload,expires_at").single();
    if (error || !proposal) {
      console.error("AI action proposal save failed:", error?.code ?? "unknown");
      return NextResponse.json({ error: "proposal_save_failed" }, { status: 500 });
    }

    const emailClaim = claims?.claims?.email;
    const actorEmail = typeof emailClaim === "string" ? emailClaim : null;
    await admin.from("audit_logs").insert({
      actor_id: userId, actor_email: actorEmail, action: "ai_action.proposal_created",
      resource_type: "ai_action_proposal", resource_id: proposal.id, outcome: "success",
      metadata: { action_type: actionType },
    });

    return NextResponse.json({
      proposal: {
        id: proposal.id, actionType: proposal.action_type, title: proposal.payload.title,
        description: proposal.payload.description ?? "", body: proposal.payload.body ?? "",
        expiresAt: proposal.expires_at,
      },
    }, { status: 201, headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("AI action proposal generation failed:", error instanceof Error ? error.name : "UnknownError");
    return NextResponse.json({ error: "proposal_generation_failed" }, { status: 502 });
  }
}
