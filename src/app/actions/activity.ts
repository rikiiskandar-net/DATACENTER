"use server";

import "server-only";
import { requirePermission } from "@/lib/auth/authorization";
import { createClient } from "@/lib/supabase/server";

export type ActivityItem = {
  id: string;
  action: string;
  resource_type: string;
  outcome: string;
  created_at: string;
};

/** Fetches the latest 8 audit log entries for the topbar activity bell. */
export async function getRecentActivity(): Promise<ActivityItem[]> {
  try {
    await requirePermission("dashboard.read");
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("audit_logs")
      .select("id,action,resource_type,outcome,created_at")
      .order("created_at", { ascending: false })
      .limit(8);

    if (error || !data) return [];
    return data as ActivityItem[];
  } catch {
    return [];
  }
}
