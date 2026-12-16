import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const supabase = await createClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();

  if (claimsError || !claimsData?.claims?.sub) {
    redirect("/login");
  }

  const userId = claimsData.claims.sub;

  const [{ data: profile, error: profileError }, { data: assignments, error: rolesError }] =
    await Promise.all([
      supabase
        .from("user_profiles")
        .select("account_status")
        .eq("id", userId)
        .maybeSingle(),
      supabase
        .from("user_roles")
        .select("roles!inner(code)")
        .eq("user_id", userId),
    ]);

  if (profileError || rolesError || profile?.account_status !== "active" || !assignments?.length) {
    redirect("/access-denied");
  }

  const hasDashboardRole = assignments.some((assignment) => {
    const role = assignment.roles;
    return role?.code === "super_admin" || role?.code === "admin";
  });

  if (!hasDashboardRole) {
    redirect("/access-denied");
  }

  return children;
}
