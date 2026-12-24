import type { ReactNode } from "react";
import { requirePermission } from "@/lib/auth/authorization";
import { createClient } from "@/lib/supabase/server";
import { DashboardShell } from "@/components/dashboard-shell";

type Role = { code: string; name: string };
type PermissionRelation = { code: string } | { code: string }[] | null;

function includesPermission(relation: PermissionRelation, code: string) {
  const list = Array.isArray(relation) ? relation : relation ? [relation] : [];
  return list.some((permission) => permission.code === code);
}

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const { userId } = await requirePermission("dashboard.read");
  const supabase = await createClient();

  const [{ data: profile }, { data: assignments }] = await Promise.all([
    supabase.from("user_profiles").select("display_name,email,avatar_url").eq("id", userId).maybeSingle(),
    supabase.from("user_roles").select("role_id,roles!inner(code,name)").eq("user_id", userId),
  ]);

  const roleIds = (assignments ?? []).map((assignment) => assignment.role_id);
  const roles = (assignments ?? []).flatMap((assignment) => {
    const relation = assignment.roles as Role | Role[] | null;
    return relation == null ? [] : Array.isArray(relation) ? relation : [relation];
  });
  const { data: permissionGrants } = roleIds.length
    ? await supabase.from("role_permissions").select("permissions!inner(code)").in("role_id", roleIds)
    : { data: [] };
  const canUseAI = Boolean(permissionGrants?.some((grant) =>
    includesPermission(grant.permissions as PermissionRelation, "ai.use"),
  ));
  const canManageBlog = Boolean(permissionGrants?.some((grant) =>
    includesPermission(grant.permissions as PermissionRelation, "blog.read"),
  ));

  const primaryRole = roles.find((role) => role.code === "super_admin") ?? roles[0];
  const email = profile?.email ?? "";
  const user = {
    displayName: profile?.display_name?.trim() || email || "Account",
    email,
    roleName: primaryRole?.name ?? "Administrator",
    canUseAI,
    canManageBlog,
    avatarUrl: profile?.avatar_url
      ? supabase.storage.from("profile-avatars").getPublicUrl(profile.avatar_url).data.publicUrl
      : null,
  };

  return <DashboardShell user={user}>{children}</DashboardShell>;
}
