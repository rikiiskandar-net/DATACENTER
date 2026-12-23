import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const CODE_PATTERN = /^[0-9a-f]{32}$/i;
const DEVICE_NAME_MAX = 120;
const VERSION_MAX = 32;

function cleanText(value: unknown, maxLength: number): string | null {
  if (typeof value !== "string") return null;
  const cleaned = value.trim();
  if (!cleaned || cleaned.length > maxLength || /[\u0000-\u001f\u007f]/.test(cleaned)) return null;
  return cleaned;
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const code = typeof body?.code === "string" ? body.code.trim().toUpperCase() : "";

  if (!CODE_PATTERN.test(code)) {
    return NextResponse.json({ error: "invalid_pairing_code" }, { status: 400 });
  }

  const deviceName = cleanText(body?.deviceName, DEVICE_NAME_MAX);
  const platform = cleanText(body?.platform, 16);
  const architecture = cleanText(body?.architecture, 16);
  const agentVersion = cleanText(body?.agentVersion, VERSION_MAX);

  if (
    !deviceName
    || !platform || !["linux", "windows", "darwin"].includes(platform)
    || !architecture || !["amd64", "arm64", "386", "arm"].includes(architecture)
    || !agentVersion
  ) {
    return NextResponse.json({ error: "invalid_device_metadata" }, { status: 400 });
  }

  const admin = createAdminClient();
  const codeHash = createHash("sha256").update(code).digest("hex");
  const { data: consumedRows, error: consumeError } = await admin.rpc(
    "consume_desktop_agent_pairing_code",
    { p_code_hash: codeHash },
  );

  if (consumeError) {
    return NextResponse.json({ error: "pairing_unavailable" }, { status: 503 });
  }

  const ownerId = Array.isArray(consumedRows) ? consumedRows[0]?.owner_id : null;
  if (typeof ownerId !== "string") {
    return NextResponse.json({ error: "pairing_code_expired_or_used" }, { status: 401 });
  }

  const deviceToken = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(deviceToken).digest("hex");
  const { data: device, error: insertError } = await admin
    .from("desktop_agent_devices")
    .insert({
      owner_id: ownerId,
      device_name: deviceName,
      platform,
      architecture,
      agent_version: agentVersion,
      token_hash: tokenHash,
      last_seen_at: new Date().toISOString(),
    })
    .select("id")
    .single();

  if (insertError || !device) {
    return NextResponse.json({ error: "device_registration_failed" }, { status: 503 });
  }

  // The raw device token is returned once. Only its SHA-256 hash is persisted.
  return NextResponse.json(
    { deviceId: device.id, deviceToken },
    { status: 201, headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}
