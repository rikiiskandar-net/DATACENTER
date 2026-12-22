import { NextResponse } from "next/server";
import { hasPermission } from "@/lib/auth/authorization";
import { getAvailableAIModels, getDefaultAISelection } from "@/lib/ai/provider";

export async function GET() {
  if (!(await hasPermission("ai.use"))) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  return NextResponse.json({
    models: getAvailableAIModels(),
    defaultSelection: getDefaultAISelection(),
  }, { headers: { "Cache-Control": "private, no-store" } });
}
