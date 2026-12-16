"use server";

import { randomUUID, createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth/authorization";
import { createAdminClient } from "@/lib/supabase/admin";

const USERS_PATH = "/users";

function normalizedEmail(value: FormDataEntryValue | null) {
  return String(value ?? "").trim().toLowerCase();
}

async function writeAudit(
  admin: ReturnType<typeof createAdminClient>,
  actorId: string,
  action: string,
  resourceId: string,
  metadata: Record<string, unknown> = {},
) {
  const { data: actor } = await admin.from("user_profiles").select("email").eq("id", actorId).maybeSingle();
  const { error } = await admin.from("audit_logs").insert({
    actor_id: actorId,
    actor_email: actor?.email ?? null,
    action,
    resource_type: "user",
    resource_id: resourceId,
    outcome: "success",
    metadata,
  });

  if (error) throw new Error("The operation succeeded but its audit event could not be recorded. Contact the system owner.");
}

export async function inviteAdmin(formData: FormData) {
  const { userId } = await requirePermission("users.manage");
  const email = normalizedEmail(formData.get("email"));

  if (!/^\S+@\S+\.\S+$/.test(email)) redirect(USERS_PATH + "?error=invalid-email");

  const admin = createAdminClient();
  const { data: existingUsers, error: usersError } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (usersError) redirect(USERS_PATH + "?error=lookup-failed");

  if (existingUsers.users.some((user) => user.email?.toLowerCase() === email)) {
    redirect(USERS_PATH + "?error=user-exists");
  }

  const { data: pending, error: pendingError } = await admin
    .from("admin_invitations")
    .select("id")
    .eq("email", email)
    .eq("status", "pending")
    .gt("expires_at", new Date().toISOString())
    .limit(1);

  if (pendingError) redirect(USERS_PATH + "?error=lookup-failed");
  if (pending?.length) redirect(USERS_PATH + "?error=invite-pending");

  const { data: role, error: roleError } = await admin
    .from("roles")
    .select("id")
    .eq("code", "admin")
    .single();

  if (roleError || !role) redirect(USERS_PATH + "?error=role-unavailable");

  const invitationId = randomUUID();
  const tokenHash = createHash("sha256").update(randomUUID()).digest("hex");
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

  const { error: insertError } = await admin.from("admin_invitations").insert({
    id: invitationId,
    email,
    token_hash: tokenHash,
    invited_by: userId,
    intended_role_id: role.id,
    status: "pending",
    expires_at: expiresAt,
  });

  if (insertError) redirect(USERS_PATH + "?error=invite-create-failed");

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  if (!siteUrl) {
    await admin.from("admin_invitations").update({ status: "revoked" }).eq("id", invitationId);
    redirect(USERS_PATH + "?error=site-url-missing");
  }

  const redirectTo = new URL("/auth/callback?next=/accept-invite", siteUrl).toString();
  const { error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, {
    redirectTo,
    data: { datacenter_invitation_id: invitationId },
  });

  if (inviteError) {
    await admin.from("admin_invitations").update({ status: "revoked" }).eq("id", invitationId);
    redirect(USERS_PATH + "?error=invite-send-failed");
  }

  await writeAudit(admin, userId, "admin.invitation.created", invitationId, { email, role: "admin" });
  revalidatePath(USERS_PATH);
  redirect(USERS_PATH + "?notice=invited");
}

export async function changeAdminRole(formData: FormData) {
  const { userId: actorId } = await requirePermission("users.manage");
  const targetId = String(formData.get("userId") ?? "");
  if (!targetId || targetId === actorId) redirect(USERS_PATH + "?error=invalid-target");

  const admin = createAdminClient();
  const { data: targetRoles, error: targetError } = await admin
    .from("user_roles")
    .select("roles!inner(code)")
    .eq("user_id", targetId);

  if (targetError) redirect(USERS_PATH + "?error=lookup-failed");
  if (targetRoles?.some((item) => item.roles.some((role) => role.code === "super_admin"))) {
    redirect(USERS_PATH + "?error=protected-account");
  }
  const { data: targetProfile, error: profileLookupError } = await admin
    .from("user_profiles")
    .select("account_status")
    .eq("id", targetId)
    .maybeSingle();
  if (profileLookupError || targetProfile?.account_status !== "active") {
    redirect(USERS_PATH + "?error=invalid-target");
  }

  const { data: adminRole, error: roleError } = await admin.from("roles").select("id").eq("code", "admin").single();
  if (roleError || !adminRole) redirect(USERS_PATH + "?error=role-unavailable");

  const { error: addError } = await admin.from("user_roles").upsert(
    { user_id: targetId, role_id: adminRole.id, assigned_by: actorId },
    { onConflict: "user_id,role_id", ignoreDuplicates: true },
  );
  if (addError) redirect(USERS_PATH + "?error=role-update-failed");

  const { error: removeError } = await admin
    .from("user_roles")
    .delete()
    .eq("user_id", targetId)
    .neq("role_id", adminRole.id);

  if (removeError) redirect(USERS_PATH + "?error=role-update-partial");

  await writeAudit(admin, actorId, "admin.role.changed", targetId, { role: "admin" });
  revalidatePath(USERS_PATH);
  redirect(USERS_PATH + "?notice=role-updated");
}

export async function deactivateAdmin(formData: FormData) {
  const { userId: actorId } = await requirePermission("users.manage");
  const targetId = String(formData.get("userId") ?? "");
  if (!targetId || targetId === actorId) redirect(USERS_PATH + "?error=invalid-target");

  const admin = createAdminClient();
  const { data: targetRoles, error: targetError } = await admin
    .from("user_roles")
    .select("roles!inner(code)")
    .eq("user_id", targetId);

  if (targetError) redirect(USERS_PATH + "?error=lookup-failed");
  if (targetRoles?.some((item) => item.roles.some((role) => role.code === "super_admin"))) {
    redirect(USERS_PATH + "?error=protected-account");
  }
  if (!targetRoles?.some((item) => item.roles.some((role) => role.code === "admin"))) {
    redirect(USERS_PATH + "?error=invalid-target");
  }

  const { error: profileError } = await admin
    .from("user_profiles")
    .update({ account_status: "suspended" })
    .eq("id", targetId);

  if (profileError) redirect(USERS_PATH + "?error=deactivate-failed");

  const { error: authError } = await admin.auth.admin.updateUserById(targetId, { ban_duration: "876000h" });
  if (authError) redirect(USERS_PATH + "?error=deactivate-partial");

  await writeAudit(admin, actorId, "admin.account.deactivated", targetId);
  revalidatePath(USERS_PATH);
  redirect(USERS_PATH + "?notice=deactivated");
}

export async function revokeInvitation(formData: FormData) {
  const { userId: actorId } = await requirePermission("users.manage");
  const invitationId = String(formData.get("invitationId") ?? "");
  if (!invitationId) redirect(USERS_PATH + "?error=invalid-invitation");

  const admin = createAdminClient();
  const { data: invitation, error: lookupError } = await admin
    .from("admin_invitations")
    .select("email,status")
    .eq("id", invitationId)
    .maybeSingle();

  if (lookupError || !invitation || invitation.status !== "pending") {
    redirect(USERS_PATH + "?error=invitation-not-pending");
  }

  const { error } = await admin
    .from("admin_invitations")
    .update({ status: "revoked" })
    .eq("id", invitationId)
    .eq("status", "pending");

  if (error) redirect(USERS_PATH + "?error=revoke-failed");

  await writeAudit(admin, actorId, "admin.invitation.revoked", invitationId, { email: invitation.email });
  revalidatePath(USERS_PATH);
  redirect(USERS_PATH + "?notice=invitation-revoked");
}
