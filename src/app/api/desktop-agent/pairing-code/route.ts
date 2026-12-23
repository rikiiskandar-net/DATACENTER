import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { hasPermission } from "@/lib/auth/authorization";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const PAIRING_CODE_TTL_MS = 10 * 60 * 1000;

export async function POST() {
  if (!(await hasPermission("ai.use"))) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const supabase = await createClient();
  const { data: claims, error: claimsError } = await supabase.auth.getClaims();
  const ownerId = claims?.claims?.sub;

  if (claimsError || typeof ownerId !== "string") {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  const now = new Date();
  const { error: revokeError } = await admin
    .from("desktop_agent_pairing_codes")
    .update({ revoked_at: now.toISOString() })
    .eq("owner_id", ownerId)
    .is("used_at", null)
    .is("revoked_at", null);

  if (revokeError) {
    return NextResponse.json({ error: "pairing_code_unavailable" }, { status: 503 });
  }

  const code = randomBytes(16).toString("hex").toUpperCase();
  const codeHash = createHash("sha256").update(code).digest("hex");
  const expiresAt = new Date(now.getTime() + PAIRING_CODE_TTL_MS).toISOString();

  const { error: insertError } = await admin.from("desktop_agent_pairing_codes").insert({
    owner_id: ownerId,
    code_hash: codeHash,
    expires_at: expiresAt,
  });

  if (insertError) {
    return NextResponse.json({ error: "pairing_code_unavailable" }, { status: 503 });
  }

  return NextResponse.json(
    { code, expiresAt },
    { headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}
