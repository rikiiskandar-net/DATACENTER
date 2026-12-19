import "server-only";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

type PermissionRelation = { code: string } | { code: string }[] | null | undefined;

function relationIncludesPermission(
  relation: PermissionRelation,
  permissionCode: string,
): boolean {
  const permissions = Array.isArray(relation)
    ? relation
    : relation
      ? [relation]
      : [];

  return permissions.some((permission) => permission.code === permissionCode);
}

export async function requirePermission(permissionCode: string) {
  const supabase = await createClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();

  if (claimsError || !claimsData?.claims?.sub) {
    redirect("/login");
  }

  const { data: assurance, error: assuranceError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (assuranceError || (assurance.nextLevel === "aal2" && assurance.currentLevel !== "aal2")) redirect("/login/mfa");

  const userId = claimsData.claims.sub;
  const { data: profile, error: profileError } = await supabase
    .from("user_profiles")
    .select("account_status")
    .eq("id", userId)
    .maybeSingle();

  if (profileError || profile?.account_status !== "active") {
    redirect("/access-denied");
  }

  const { data: assignments, error: rolesError } = await supabase
    .from("user_roles")
    .select("role_id")
    .eq("user_id", userId);

  if (rolesError || !assignments?.length) {
    redirect("/access-denied");
  }

  const roleIds = assignments.map((assignment) => assignment.role_id);
  const { data: grants, error: permissionsError } = await supabase
    .from("role_permissions")
    .select("permissions!inner(code)")
    .in("role_id", roleIds);

  if (permissionsError || !grants?.some((grant) =>
    relationIncludesPermission(grant.permissions, permissionCode),
  )) {
    redirect("/access-denied");
  }

  return { userId };
}

export async function hasPermission(permissionCode: string) {
  const supabase = await createClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  if (claimsError || !claimsData?.claims?.sub) return false;
  const { data: assurance, error: assuranceError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (assuranceError || (assurance.nextLevel === "aal2" && assurance.currentLevel !== "aal2")) return false;

  const userId = claimsData.claims.sub;
  const { data: profile, error: profileError } = await supabase
    .from("user_profiles")
    .select("account_status")
    .eq("id", userId)
    .maybeSingle();
  if (profileError || profile?.account_status !== "active") return false;

  const { data: assignments, error: rolesError } = await supabase
    .from("user_roles")
    .select("role_id")
    .eq("user_id", userId);
  if (rolesError || !assignments?.length) return false;

  const roleIds = assignments.map((assignment) => assignment.role_id);
  const { data: grants, error: permissionsError } = await supabase
    .from("role_permissions")
    .select("permissions!inner(code)")
    .in("role_id", roleIds);

  return !permissionsError && Boolean(grants?.some((grant) =>
    relationIncludesPermission(grant.permissions, permissionCode),
  ));
}
