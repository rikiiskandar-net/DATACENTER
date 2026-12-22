import { NextResponse } from "next/server";
import { hasPermission } from "@/lib/auth/authorization";
import { createClient } from "@/lib/supabase/server";
import { getAIModel, getDefaultAISelection } from "@/lib/ai/provider";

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
  const { data, error } = await auth.supabase.from("ai_workspace_settings")
    .select("default_provider,default_model,temperature,max_output_tokens")
    .eq("owner_id", auth.userId).maybeSingle();
  if (error) return NextResponse.json({ error: "ai_settings_load_failed" }, { status: 500 });
  const fallback = getDefaultAISelection();
  const selected = data && getAIModel(data.default_provider, data.default_model)
    ? { provider: data.default_provider, model: data.default_model }
    : fallback;
  return NextResponse.json({
    settings: {
      defaultProvider: selected?.provider ?? "groq",
      defaultModel: selected?.model ?? "openai/gpt-oss-120b",
      temperature: Number(data?.temperature ?? 0.4),
      maxOutputTokens: Number(data?.max_output_tokens ?? 1200),
    },
  }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function PUT(request: Request) {
  const auth = await getAuthorizedUser();
  if (!auth) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const body = await request.json().catch(() => null);
  const provider = typeof body?.defaultProvider === "string" ? body.defaultProvider : "";
  const model = typeof body?.defaultModel === "string" ? body.defaultModel : "";
  const temperature = typeof body?.temperature === "number" ? body.temperature : Number.NaN;
  const maxOutputTokens = typeof body?.maxOutputTokens === "number" ? body.maxOutputTokens : Number.NaN;
  if (!getAIModel(provider, model)) return NextResponse.json({ error: "provider_not_available" }, { status: 400 });
  if (!Number.isFinite(temperature) || temperature < 0 || temperature > 1 ||
      !Number.isInteger(maxOutputTokens) || maxOutputTokens < 256 || maxOutputTokens > 4096) {
    return NextResponse.json({ error: "invalid_ai_settings" }, { status: 400 });
  }
  const { data, error } = await auth.supabase.from("ai_workspace_settings").upsert({
    owner_id: auth.userId, default_provider: provider, default_model: model,
    temperature, max_output_tokens: maxOutputTokens, updated_at: new Date().toISOString(),
  }, { onConflict: "owner_id" }).select("default_provider,default_model,temperature,max_output_tokens").single();
  if (error || !data) {
    console.error("AI workspace settings save failed:", error?.code);
    return NextResponse.json({ error: "ai_settings_save_failed" }, { status: 500 });
  }
  return NextResponse.json({ settings: {
    defaultProvider: data.default_provider, defaultModel: data.default_model,
    temperature: Number(data.temperature), maxOutputTokens: data.max_output_tokens,
  } });
}
