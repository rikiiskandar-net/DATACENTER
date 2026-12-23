import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";

const ONLINE_WINDOW_MS = 120_000;
const MAX_DEVICES = 10;

type DeviceRow = {
  device_name: string;
  platform: string;
  architecture: string;
  agent_version: string;
  status: "active" | "revoked";
  last_seen_at: string | null;
  created_at: string;
};

/**
 * Returns a small, owner-scoped, read-only snapshot of paired desktop devices.
 * Device tokens and token hashes are deliberately excluded from the query.
 */
export async function getDesktopDeviceSnapshot(ownerId: string) {
  if (!ownerId) {
    throw new Error("desktop_device_owner_required");
  }

  const checkedAt = new Date();
  const { data, error } = await createAdminClient()
    .from("desktop_agent_devices")
    .select("device_name,platform,architecture,agent_version,status,last_seen_at,created_at")
    .eq("owner_id", ownerId)
    .order("created_at", { ascending: false })
    .limit(MAX_DEVICES);

  if (error) {
    throw new Error("desktop_device_snapshot_unavailable");
  }

  const devices = ((data ?? []) as DeviceRow[]).map((device) => {
    const lastSeenMs = device.last_seen_at ? Date.parse(device.last_seen_at) : Number.NaN;
    const online = device.status === "active"
      && Number.isFinite(lastSeenMs)
      && lastSeenMs >= checkedAt.getTime() - ONLINE_WINDOW_MS;

    return {
      name: device.device_name,
      operatingSystem: device.platform,
      architecture: device.architecture,
      agentVersion: device.agent_version,
      connectionStatus: device.status === "revoked"
        ? "revoked" as const
        : online
          ? "online" as const
          : "offline" as const,
      lastSeenAt: device.last_seen_at,
      pairedAt: device.created_at,
    };
  });

  return {
    checkedAt: checkedAt.toISOString(),
    onlineWindowSeconds: ONLINE_WINDOW_MS / 1000,
    totalDevices: devices.length,
    onlineDevices: devices.filter((device) => device.connectionStatus === "online").length,
    devices,
  };
}
