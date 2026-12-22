import { NextResponse } from "next/server";
import { hasPermission } from "@/lib/auth/authorization";
import { createClient } from "@/lib/supabase/server";
import { getAvailableAIModels, getDefaultAISelection } from "@/lib/ai/provider";

export async function GET() {
  if (!(await hasPermission("ai.use"))) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  const models = getAvailableAIModels();
  let defaultSelection = getDefaultAISelection();

  if (typeof userId === "string") {
    const { data: settings } = await supabase.from("ai_workspace_settings")
      .select("default_provider,default_model").eq("owner_id", userId).maybeSingle();
    const saved = models.find((item) => item.provider === settings?.default_provider && item.model === settings?.default_model);
    if (saved) defaultSelection = { provider: saved.provider, model: saved.model };
  }

  return NextResponse.json({ models, defaultSelection }, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
