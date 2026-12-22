import { NextResponse } from "next/server";
import { hasPermission } from "@/lib/auth/authorization";
import { createClient } from "@/lib/supabase/server";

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

  const { data, error } = await auth.supabase
    .from("ai_conversations")
    .select("id,title,provider,model,created_at,updated_at,last_message_at")
    .eq("owner_id", auth.userId)
    .order("last_message_at", { ascending: false })
    .limit(50);

  if (error) {
    console.error("AI conversation list failed:", error.code);
    return NextResponse.json({ error: "conversation_list_failed" }, { status: 500 });
  }

  return NextResponse.json({ conversations: data ?? [] });
}

export async function POST(request: Request) {
  const auth = await getAuthorizedUser();
  if (!auth) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const body = await request.json().catch(() => null);
  const rawTitle = typeof body?.title === "string" ? body.title.trim() : "";
  const title = rawTitle.slice(0, 120) || "Percakapan baru";

  const { data, error } = await auth.supabase
    .from("ai_conversations")
    .insert({
      owner_id: auth.userId,
      title,
      provider: "groq",
      model: "openai/gpt-oss-120b",
    })
    .select("id,title,provider,model,created_at,updated_at,last_message_at")
    .single();

  if (error || !data) {
    console.error("AI conversation create failed:", error?.code);
    return NextResponse.json({ error: "conversation_create_failed" }, { status: 500 });
  }

  return NextResponse.json({ conversation: data }, { status: 201 });
}
