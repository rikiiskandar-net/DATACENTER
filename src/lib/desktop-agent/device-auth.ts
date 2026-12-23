import "server-only";

import { createHash } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export type AuthenticatedDesktopDevice = {
  id: string;
  ownerId: string;
};

export type DesktopDeviceAuthResult =
  | { device: AuthenticatedDesktopDevice; error: null }
  | { device: null; error: "unauthorized" | "unavailable" };

/**
 * Authenticates a paired Desktop Agent using its one-time-issued bearer token.
 * The database stores only the SHA-256 token hash; callers receive no secret.
 */
export async function authenticateDesktopDevice(
  request: Request,
): Promise<DesktopDeviceAuthResult> {
  const authorization = request.headers.get("authorization") ?? "";
  const match = authorization.match(/^Bearer ([A-Za-z0-9_-]{43})$/);
  const token = match?.[1];

  if (!token || !TOKEN_PATTERN.test(token)) {
    return { device: null, error: "unauthorized" };
  }

  const tokenHash = createHash("sha256").update(token).digest("hex");
  const { data, error } = await createAdminClient()
    .from("desktop_agent_devices")
    .select("id,owner_id")
    .eq("token_hash", tokenHash)
    .eq("status", "active")
    .maybeSingle();

  if (error) {
    return { device: null, error: "unavailable" };
  }

  if (!data || typeof data.id !== "string" || typeof data.owner_id !== "string") {
    return { device: null, error: "unauthorized" };
  }

  return {
    device: { id: data.id, ownerId: data.owner_id },
    error: null,
  };
}
