"use server";

import "server-only";
import { hasPermission } from "@/lib/auth/authorization";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export type ActivityItem = {
  id: string;
  action: string;
  resource_type: string;
  outcome: string;
  created_at: string;
};

export type ActivityFeed = {
  items: ActivityItem[];
  lastSeenAt: string | null;
  canView: boolean;
};

export async function getRecentActivity(): Promise<ActivityFeed> {
  try {
    if (!await hasPermission("audit.read")) {
      return { items: [], lastSeenAt: null, canView: false };
    }

    const supabase = await createClient();
    const { data: claims, error: claimsError } = await supabase.auth.getClaims();
    const userId = claims?.claims?.sub;
    if (claimsError || typeof userId !== "string") {
      return { items: [], lastSeenAt: null, canView: false };
    }

    const admin = createAdminClient();
    const [{ data: rows, error }, { data: state }] = await Promise.all([
      admin.from("audit_logs")
        .select("id,action,resource_type,outcome,created_at")
        .order("created_at", { ascending: false })
        .limit(8),
      admin.from("user_notification_state")
        .select("last_seen_at")
        .eq("user_id", userId)
        .maybeSingle(),
    ]);

    return {
      items: !error && rows ? rows as ActivityItem[] : [],
      lastSeenAt: state?.last_seen_at ?? null,
      canView: true,
    };
  } catch {
    return { items: [], lastSeenAt: null, canView: false };
  }
}

export async function markActivitySeen(lastSeenAt: string): Promise<boolean> {
  if (typeof lastSeenAt !== "string" || Number.isNaN(Date.parse(lastSeenAt))) return false;
  if (!await hasPermission("audit.read")) return false;

  const supabase = await createClient();
  const { data: claims, error: claimsError } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (claimsError || typeof userId !== "string") return false;

  const admin = createAdminClient();
  const { error } = await admin.from("user_notification_state").upsert({
    user_id: userId,
    last_seen_at: new Date(lastSeenAt).toISOString(),
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id" });

  return !error;
}
