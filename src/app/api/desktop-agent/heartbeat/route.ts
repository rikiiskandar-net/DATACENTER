import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

function cleanText(value: unknown, maxLength: number): string | null {
  if (typeof value !== "string") return null;
  const cleaned = value.trim();
  if (!cleaned || cleaned.length > maxLength || /[\u0000-\u001f\u007f]/.test(cleaned)) return null;
  return cleaned;
}

export async function POST(request: Request) {
  const authorization = request.headers.get("authorization") ?? "";
  const match = authorization.match(/^Bearer ([A-Za-z0-9_-]{43})$/);
  const token = match?.[1];

  if (!token || !TOKEN_PATTERN.test(token)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const deviceName = cleanText(body?.deviceName, 120);
  const platform = cleanText(body?.platform, 16);
  const architecture = cleanText(body?.architecture, 16);
  const agentVersion = cleanText(body?.agentVersion, 32);

  if (
    !deviceName
    || !platform || !["linux", "windows", "darwin"].includes(platform)
    || !architecture || !["amd64", "arm64", "386", "arm"].includes(architecture)
    || !agentVersion
  ) {
    return NextResponse.json({ error: "invalid_heartbeat" }, { status: 400 });
  }

  const tokenHash = createHash("sha256").update(token).digest("hex");
  const admin = createAdminClient();
  const { data: device, error: lookupError } = await admin
    .from("desktop_agent_devices")
    .select("id")
    .eq("token_hash", tokenHash)
    .eq("status", "active")
    .maybeSingle();

  if (lookupError) {
    return NextResponse.json({ error: "device_lookup_failed" }, { status: 503 });
  }
  if (!device) {
    return NextResponse.json({ error: "device_revoked_or_unknown" }, { status: 401 });
  }

  const { error: updateError } = await admin
    .from("desktop_agent_devices")
    .update({
      device_name: deviceName,
      platform,
      architecture,
      agent_version: agentVersion,
      last_seen_at: new Date().toISOString(),
    })
    .eq("id", device.id)
    .eq("status", "active");

  if (updateError) {
    return NextResponse.json({ error: "heartbeat_failed" }, { status: 503 });
  }

  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store, max-age=0" } });
}
