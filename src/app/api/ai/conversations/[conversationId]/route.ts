import { NextResponse } from "next/server";
import { hasPermission } from "@/lib/auth/authorization";
import { createClient } from "@/lib/supabase/server";
import { getAIModel } from "@/lib/ai/provider";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(
  _request: Request,
  context: { params: Promise<{ conversationId: string }> },
) {
  if (!(await hasPermission("ai.use"))) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const { conversationId } = await context.params;
  if (!UUID_PATTERN.test(conversationId)) {
    return NextResponse.json({ error: "invalid_conversation_id" }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: claims, error: claimsError } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;

  if (claimsError || typeof userId !== "string") {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { data: conversation, error: conversationError } = await supabase
    .from("ai_conversations")
    .select("id,title,provider,model,created_at,updated_at,last_message_at")
    .eq("id", conversationId)
    .eq("owner_id", userId)
    .maybeSingle();

  if (conversationError || !conversation) {
    return NextResponse.json({ error: "conversation_not_found" }, { status: 404 });
  }

  const { data: rows, error: messagesError } = await supabase
    .from("ai_messages")
    .select("id,role,content,created_at")
    .eq("conversation_id", conversationId)
    .eq("owner_id", userId)
    .order("created_at", { ascending: true })
    .limit(100);

  if (messagesError) {
    console.error("AI message history failed:", messagesError.code);
    return NextResponse.json({ error: "message_history_failed" }, { status: 500 });
  }

  const messages = (rows ?? []).map((message) => ({
    id: message.id,
    role: message.role,
    parts: [{ type: "text" as const, text: message.content }],
    metadata: { createdAt: message.created_at },
  }));

  return NextResponse.json({ conversation, messages });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ conversationId: string }> },
) {
  if (!(await hasPermission("ai.use"))) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const { conversationId } = await context.params;
  if (!UUID_PATTERN.test(conversationId)) {
    return NextResponse.json({ error: "invalid_conversation_id" }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: claims, error: claimsError } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;

  if (claimsError || typeof userId !== "string") {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { data, error } = await supabase
    .from("ai_conversations")
    .delete()
    .eq("id", conversationId)
    .eq("owner_id", userId)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("AI conversation delete failed:", error.code);
    return NextResponse.json({ error: "conversation_delete_failed" }, { status: 500 });
  }
  if (!data) return NextResponse.json({ error: "conversation_not_found" }, { status: 404 });

  return NextResponse.json({ deleted: true });
}


export async function PATCH(
  request: Request,
  context: { params: Promise<{ conversationId: string }> },
) {
  if (!(await hasPermission("ai.use"))) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const { conversationId } = await context.params;
  if (!UUID_PATTERN.test(conversationId)) {
    return NextResponse.json({ error: "invalid_conversation_id" }, { status: 400 });
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "invalid_conversation_update" }, { status: 400 });
  }

  const updates: Record<string, string> = {};
  if (body.title !== undefined) {
    if (typeof body.title !== "string" || !body.title.trim() || body.title.trim().length > 120) {
      return NextResponse.json({ error: "invalid_conversation_title" }, { status: 400 });
    }
    updates.title = body.title.trim();
  }
  if (body.provider !== undefined || body.model !== undefined) {
    if (typeof body.provider !== "string" || typeof body.model !== "string" ||
        !getAIModel(body.provider, body.model)) {
      return NextResponse.json({ error: "provider_not_available" }, { status: 400 });
    }
    updates.provider = body.provider;
    updates.model = body.model;
  }
  if (!Object.keys(updates).length) {
    return NextResponse.json({ error: "empty_conversation_update" }, { status: 400 });
  }
  updates.updated_at = new Date().toISOString();

  const supabase = await createClient();
  const { data: claims, error: claimsError } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (claimsError || typeof userId !== "string") {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { data, error } = await supabase.from("ai_conversations")
    .update(updates)
    .eq("id", conversationId)
    .eq("owner_id", userId)
    .select("id,title,provider,model,created_at,updated_at,last_message_at")
    .maybeSingle();

  if (error || !data) {
    console.error("AI conversation update failed:", error?.code);
    return NextResponse.json({ error: "conversation_update_failed" }, { status: 404 });
  }
  return NextResponse.json({ conversation: data });
}
