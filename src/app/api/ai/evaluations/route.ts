import { NextResponse } from "next/server";
import { hasPermission } from "@/lib/auth/authorization";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

async function getOwner() {
  if (!(await hasPermission("ai.use"))) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const ownerId = data?.claims?.sub;
  if (error || typeof ownerId !== "string") return null;
  return { ownerId };
}

export async function GET() {
  const auth = await getOwner();
  if (!auth) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const admin = createAdminClient();
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const [eventsResult, feedbackResult] = await Promise.all([
    admin.from("ai_generation_events")
      .select("provider,model,status,latency_ms,input_tokens,output_tokens,created_at", { count: "exact" })
      .eq("owner_id", auth.ownerId).gte("created_at", since)
      .order("created_at", { ascending: false }).limit(1000),
    admin.from("ai_response_feedback")
      .select("rating,created_at", { count: "exact" })
      .eq("owner_id", auth.ownerId).gte("created_at", since)
      .order("created_at", { ascending: false }).limit(1000),
  ]);

  if (eventsResult.error || feedbackResult.error) {
    console.error("AI evaluation metrics query failed.");
    return NextResponse.json({ error: "metrics_unavailable" }, { status: 503 });
  }

  const events = eventsResult.data ?? [];
  const feedback = feedbackResult.data ?? [];
  const successful = events.filter((item) => item.status === "success");
  const failed = events.length - successful.length;
  const latencyValues = successful.map((item) => Number(item.latency_ms)).filter(Number.isFinite);
  const totalTokens = events.reduce((sum, item) =>
    sum + Number(item.input_tokens ?? 0) + Number(item.output_tokens ?? 0), 0);
  const positive = feedback.filter((item) => item.rating === 1).length;
  const negative = feedback.length - positive;
  const byProvider = ["groq", "google", "bazaarlink"].map((provider) => {
    const rows = events.filter((item) => item.provider === provider);
    const ok = rows.filter((item) => item.status === "success");
    const durations = ok.map((item) => Number(item.latency_ms)).filter(Number.isFinite);
    return {
      provider,
      requests: rows.length,
      successful: ok.length,
      failed: rows.length - ok.length,
      averageLatencyMs: durations.length ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length) : null,
      tokens: rows.reduce((sum, item) => sum + Number(item.input_tokens ?? 0) + Number(item.output_tokens ?? 0), 0),
    };
  });

  return NextResponse.json({
    periodDays: 30,
    sampleLimited: (eventsResult.count ?? 0) > events.length || (feedbackResult.count ?? 0) > feedback.length,
    totals: {
      requests: eventsResult.count ?? 0,
      successful: successful.length,
      failed,
      successRate: events.length ? Math.round((successful.length / events.length) * 100) : null,
      averageLatencyMs: latencyValues.length ? Math.round(latencyValues.reduce((a, b) => a + b, 0) / latencyValues.length) : null,
      tokens: totalTokens,
      feedback: feedbackResult.count ?? 0,
      positive,
      negative,
      positiveRate: feedback.length ? Math.round((positive / feedback.length) * 100) : null,
    },
    byProvider,
  });
}

export async function POST(request: Request) {
  const auth = await getOwner();
  if (!auth) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const body = await request.json().catch(() => null);
  const conversationId = typeof body?.conversationId === "string" ? body.conversationId : "";
  const messageText = typeof body?.messageText === "string" ? body.messageText.trim() : "";
  const rating = body?.rating;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(conversationId)
    || !messageText || messageText.length > 20000 || (rating !== 1 && rating !== -1)) {
    return NextResponse.json({ error: "invalid_feedback" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: message, error: messageError } = await admin.from("ai_messages")
    .select("id")
    .eq("conversation_id", conversationId)
    .eq("owner_id", auth.ownerId)
    .eq("role", "assistant")
    .eq("content", messageText)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (messageError || !message) return NextResponse.json({ error: "message_not_found" }, { status: 404 });

  const { error } = await admin.from("ai_response_feedback").upsert({
    owner_id: auth.ownerId,
    conversation_id: conversationId,
    message_id: message.id,
    rating,
  }, { onConflict: "owner_id,message_id" });

  if (error) {
    console.error("AI response feedback save failed.");
    return NextResponse.json({ error: "feedback_save_failed" }, { status: 500 });
  }

  return NextResponse.json({ saved: true });
}
