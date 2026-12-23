import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { authenticateDesktopDevice } from "@/lib/desktop-agent/device-auth";

export const runtime = "nodejs";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const ERROR_CODE_PATTERN = /^[a-z0-9_]{1,80}$/;
const MAX_RESULT_BYTES = 128 * 1024;
const MAX_REQUEST_BYTES = 140 * 1024;

export async function POST(request: Request) {
  const auth = await authenticateDesktopDevice(request);
  if (!auth.device) {
    return NextResponse.json(
      { error: auth.error === "unavailable" ? "device_lookup_failed" : "unauthorized" },
      { status: auth.error === "unavailable" ? 503 : 401 },
    );
  }

  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BYTES) {
    return NextResponse.json({ error: "request_too_large" }, { status: 413 });
  }

  const rawBody = await request.text();
  if (Buffer.byteLength(rawBody, "utf8") > MAX_REQUEST_BYTES) {
    return NextResponse.json({ error: "request_too_large" }, { status: 413 });
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBody || "null");
  } catch {
    return NextResponse.json({ error: "invalid_result" }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "invalid_result" }, { status: 400 });
  }

  const value = body as Record<string, unknown>;
  if (Object.keys(value).some((key) => !["commandId", "claimToken", "status", "result", "errorCode"].includes(key))) {
    return NextResponse.json({ error: "invalid_result" }, { status: 400 });
  }

  const commandId = value.commandId;
  const claimToken = value.claimToken;
  const status = value.status;

  if (
    typeof commandId !== "string" || !UUID_PATTERN.test(commandId)
    || typeof claimToken !== "string" || !TOKEN_PATTERN.test(claimToken)
    || (status !== "succeeded" && status !== "failed")
  ) {
    return NextResponse.json({ error: "invalid_result" }, { status: 400 });
  }

  const claimTokenHash = createHash("sha256").update(claimToken).digest("hex");
  const update: Record<string, unknown> = {
    status,
    completed_at: new Date().toISOString(),
    claim_token_hash: null,
  };

  if (status === "succeeded") {
    if (!value.result || typeof value.result !== "object" || Array.isArray(value.result) || value.errorCode !== undefined) {
      return NextResponse.json({ error: "invalid_result" }, { status: 400 });
    }
    const resultJson = JSON.stringify(value.result);
    if (Buffer.byteLength(resultJson, "utf8") > MAX_RESULT_BYTES) {
      return NextResponse.json({ error: "result_too_large" }, { status: 413 });
    }
    update.result = value.result;
    update.error_code = null;
  } else {
    if (typeof value.errorCode !== "string" || !ERROR_CODE_PATTERN.test(value.errorCode) || value.result !== undefined) {
      return NextResponse.json({ error: "invalid_result" }, { status: 400 });
    }
    update.result = null;
    update.error_code = value.errorCode;
  }

  const { data, error } = await createAdminClient()
    .from("desktop_agent_commands")
    .update(update)
    .eq("id", commandId)
    .eq("device_id", auth.device.id)
    .eq("owner_id", auth.device.ownerId)
    .eq("status", "claimed")
    .eq("claim_token_hash", claimTokenHash)
    .gt("expires_at", new Date().toISOString())
    .select("id")
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: "command_result_save_failed" }, { status: 503 });
  }
  if (!data) {
    return NextResponse.json({ error: "command_not_claimed_or_expired" }, { status: 409 });
  }

  return NextResponse.json(
    { ok: true },
    { headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}
