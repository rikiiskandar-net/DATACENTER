import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";

const ONLINE_WINDOW_MS = 120_000;
const COMMAND_TTL_MS = 45_000;
const MAX_WAIT_MS = 12_000;
const POLL_INTERVAL_MS = 650;

export type DesktopWorkspaceOperation = "list" | "tree" | "read" | "search";

export type DesktopWorkspaceInput = {
  operation: DesktopWorkspaceOperation;
  workspaceRoot?: string;
  relativePath?: string;
  query?: string;
};

const ACTION_BY_OPERATION: Record<DesktopWorkspaceOperation, string> = {
  list: "workspace.list",
  tree: "workspace.tree",
  read: "workspace.read",
  search: "workspace.search",
};

function pause(milliseconds: number) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

/**
 * Enqueues one owner-scoped read-only command for the most recently seen
 * active device, then waits briefly for the paired local agent to complete it.
 * This helper never creates write, shell, browser, or desktop-control actions.
 */
export async function requestDesktopWorkspaceCommand(
  ownerId: string,
  input: DesktopWorkspaceInput,
) {
  if (!ownerId) return { available: false as const, error: "unauthorized" as const };

  const admin = createAdminClient();
  const { data: devices, error: deviceError } = await admin
    .from("desktop_agent_devices")
    .select("id,last_seen_at,status")
    .eq("owner_id", ownerId)
    .eq("status", "active")
    .order("last_seen_at", { ascending: false })
    .limit(10);

  if (deviceError) return { available: false as const, error: "device_lookup_failed" as const };

  const now = Date.now();
  const device = (devices ?? []).find((candidate) => {
    const lastSeen = candidate.last_seen_at ? Date.parse(candidate.last_seen_at) : Number.NaN;
    return Number.isFinite(lastSeen) && lastSeen >= now - ONLINE_WINDOW_MS;
  });

  if (!device) return { available: false as const, error: "desktop_agent_offline" as const };

  const action = ACTION_BY_OPERATION[input.operation];
  if (!action) return { available: false as const, error: "unsupported_operation" as const };

  let payload: Record<string, string> = {};
  switch (input.operation) {
    case "list":
      if (input.workspaceRoot || input.relativePath || input.query) {
        return { available: false as const, error: "invalid_operation_arguments" as const };
      }
      break;
    case "tree":
      if (!input.workspaceRoot || input.workspaceRoot.length > 1024 || (input.relativePath?.length ?? 0) > 1024) {
        return { available: false as const, error: "invalid_operation_arguments" as const };
      }
      payload = { workspaceRoot: input.workspaceRoot, relativePath: input.relativePath ?? "." };
      break;
    case "read":
      if (!input.workspaceRoot || input.workspaceRoot.length > 1024 || !input.relativePath || input.relativePath.length > 1024) {
        return { available: false as const, error: "invalid_operation_arguments" as const };
      }
      payload = { workspaceRoot: input.workspaceRoot, relativePath: input.relativePath };
      break;
    case "search":
      if (!input.workspaceRoot || input.workspaceRoot.length > 1024 || !input.query || input.query.length < 2 || input.query.length > 120) {
        return { available: false as const, error: "invalid_operation_arguments" as const };
      }
      payload = { workspaceRoot: input.workspaceRoot, query: input.query };
      break;
  }

  const expiresAt = new Date(Date.now() + COMMAND_TTL_MS).toISOString();
  const { data: queued, error: queueError } = await admin
    .from("desktop_agent_commands")
    .insert({
      owner_id: ownerId,
      device_id: device.id,
      action,
      payload,
      expires_at: expiresAt,
    })
    .select("id")
    .single();

  if (queueError || !queued) {
    return { available: false as const, error: "command_queue_failed" as const };
  }

  const deadline = Date.now() + MAX_WAIT_MS;
  while (Date.now() < deadline) {
    const { data: command, error: commandError } = await admin
      .from("desktop_agent_commands")
      .select("status,result,error_code,expires_at")
      .eq("id", queued.id)
      .eq("owner_id", ownerId)
      .eq("device_id", device.id)
      .maybeSingle();

    if (commandError) {
      return { available: false as const, error: "command_status_unavailable" as const };
    }
    if (!command) {
      return { available: false as const, error: "command_not_found" as const };
    }

    if (command.status === "succeeded" && command.result && typeof command.result === "object") {
      const safeResult = command.result;
      // Keep command status and timing as an audit record, but do not retain
      // source-code contents in the command queue after returning them to AI.
      await admin
        .from("desktop_agent_commands")
        .update({ result: null })
        .eq("id", queued.id)
        .eq("owner_id", ownerId)
        .eq("device_id", device.id)
        .eq("status", "succeeded");

      return {
        available: true as const,
        operation: input.operation,
        checkedAt: new Date().toISOString(),
        result: safeResult,
      };
    }
    if (command.status === "failed") {
      return {
        available: false as const,
        error: command.error_code ?? "workspace_operation_failed",
      };
    }
    if (command.status === "expired" || command.status === "cancelled") {
      return { available: false as const, error: "command_expired" as const };
    }

    await pause(POLL_INTERVAL_MS);
  }

  await admin
    .from("desktop_agent_commands")
    .update({ status: "expired", completed_at: new Date().toISOString(), claim_token_hash: null })
    .eq("id", queued.id)
    .eq("owner_id", ownerId)
    .eq("device_id", device.id)
    .in("status", ["queued", "claimed"]);

  return { available: false as const, error: "command_timeout" as const };
}
