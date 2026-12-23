import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { authenticateDesktopDevice } from "@/lib/desktop-agent/device-auth";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const auth = await authenticateDesktopDevice(request);
  if (!auth.device) {
    return NextResponse.json(
      { error: auth.error === "unavailable" ? "device_lookup_failed" : "unauthorized" },
      { status: auth.error === "unavailable" ? 503 : 401 },
    );
  }

  const admin = createAdminClient();
  const { data, error } = await admin.rpc(
    "claim_desktop_agent_command",
    { p_device_id: auth.device.id },
  );

  if (error) {
    return NextResponse.json({ error: "command_poll_failed" }, { status: 503 });
  }

  const row = Array.isArray(data) ? data[0] : null;
  if (!row || typeof row.command_id !== "string") {
    return NextResponse.json(
      { command: null },
      { headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  }

  const claimToken = randomBytes(32).toString("base64url");
  const claimTokenHash = createHash("sha256").update(claimToken).digest("hex");
  const { data: claimed, error: claimError } = await admin
    .from("desktop_agent_commands")
    .update({ claim_token_hash: claimTokenHash })
    .eq("id", row.command_id)
    .eq("device_id", auth.device.id)
    .eq("owner_id", auth.device.ownerId)
    .eq("status", "claimed")
    .gt("expires_at", new Date().toISOString())
    .select("id,action,payload,expires_at")
    .maybeSingle();

  if (claimError) {
    return NextResponse.json({ error: "command_claim_failed" }, { status: 503 });
  }
  if (!claimed) {
    return NextResponse.json({ error: "command_claim_lost" }, { status: 409 });
  }

  return NextResponse.json(
    {
      command: {
        id: claimed.id,
        claimToken,
        action: claimed.action,
        payload: claimed.payload,
        expiresAt: claimed.expires_at,
      },
    },
    { headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}
