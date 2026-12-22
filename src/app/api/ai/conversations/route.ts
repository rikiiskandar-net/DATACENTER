import { NextResponse } from "next/server";
import { hasPermission } from "@/lib/auth/authorization";
import { createClient } from "@/lib/supabase/server";
import { getAIModel, getAvailableAIModels, getDefaultAISelection } from "@/lib/ai/provider";

async function getAuthorizedUser() {
  if (!(await hasPermission("ai.use"))) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (error || typeof userId !== "string") return null;
  return { supabase, userId };
}

export async function GET() {
  const auth = await getAuthorizedUser();
  if (!auth) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const { data, error } = await auth.supabase.from("ai_conversations")
    .select("id,title,provider,model,created_at,updated_at,last_message_at")
    .eq("owner_id", auth.userId)
    .order("last_message_at", { ascending: false })
    .limit(50);
  if (error) {
    console.error("AI conversation list failed:", error.code);
    return NextResponse.json({ error: "conversation_list_failed" }, { status: 500 });
  }
  return NextResponse.json({ conversations: data ?? [] }, {
    headers: { "Cache-Control": "private, no-store" },
  });
}

export async function POST(request: Request) {
  const auth = await getAuthorizedUser();
  if (!auth) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const body = await request.json().catch(() => null);
  const rawTitle = typeof body?.title === "string" ? body.title.trim() : "";
  const title = rawTitle.slice(0, 120) || "Percakapan baru";
  const { data: savedSettings } = await auth.supabase.from("ai_workspace_settings")
    .select("default_provider,default_model")
    .eq("owner_id", auth.userId)
    .maybeSingle();

  const available = getAvailableAIModels();
  const defaultSelection = getDefaultAISelection();
  const requestedProvider = typeof body?.provider === "string"
    ? body.provider
    : savedSettings?.default_provider ?? defaultSelection?.provider;
  const modelForProvider = available.find((item) => item.provider === requestedProvider)?.model;
  const requestedModel = typeof body?.model === "string"
    ? body.model
    : savedSettings && savedSettings.default_provider === requestedProvider
      ? savedSettings.default_model
      : modelForProvider ?? defaultSelection?.model;

  if (!requestedProvider || !requestedModel || !getAIModel(requestedProvider, requestedModel)) {
    return NextResponse.json({ error: "provider_not_available" }, { status: 503 });
  }

  const { data, error } = await auth.supabase.from("ai_conversations").insert({
    owner_id: auth.userId,
    title,
    provider: requestedProvider,
    model: requestedModel,
  }).select("id,title,provider,model,created_at,updated_at,last_message_at").single();

  if (error || !data) {
    console.error("AI conversation create failed:", error?.code);
    return NextResponse.json({ error: "conversation_create_failed" }, { status: 500 });
  }
  return NextResponse.json({ conversation: data }, { status: 201 });
}
