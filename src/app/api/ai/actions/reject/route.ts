import { NextResponse } from "next/server";
import { hasPermission } from "@/lib/auth/authorization";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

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
  const { data, error } = await admin.from("ai_action_proposals")
    .update({ status: "rejected" }).eq("id", proposalId).eq("owner_id", userId).eq("status", "pending")
    .select("id").maybeSingle();
  if (error || !data) return NextResponse.json({ error: "proposal_not_found_or_processed" }, { status: 409 });
  return NextResponse.json({ success: true });
}
