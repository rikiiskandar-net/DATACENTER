import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");

  if (!code) return NextResponse.redirect(new URL("/login?error=invite-invalid", url.origin));

  const supabase = await createClient();
  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
  if (exchangeError) return NextResponse.redirect(new URL("/login?error=invite-invalid", url.origin));

  const { data: userData, error: userError } = await supabase.auth.getUser();
  const user = userData.user;

  if (userError || !user?.email || !user.email_confirmed_at) {
    await supabase.auth.signOut();
    return NextResponse.redirect(new URL("/login?error=invite-invalid", url.origin));
  }

  const invitationId = user.user_metadata?.datacenter_invitation_id;
  if (typeof invitationId !== "string" || !invitationId) {
    return NextResponse.redirect(new URL("/login?error=invite-not-found", url.origin));
  }

  const admin = createAdminClient();
  const { data: invitation, error: invitationError } = await admin
    .from("admin_invitations")
    .select("id,email,token_hash,intended_role_id,status,expires_at")
    .eq("id", invitationId)
    .maybeSingle();

  const { data: intendedRole, error: roleLookupError } = invitation
    ? await admin.from("roles").select("code").eq("id", invitation.intended_role_id).maybeSingle()
    : { data: null, error: null };

  const invitationToken = url.searchParams.get("invite_token") ?? "";
  const suppliedTokenHash = createHash("sha256").update(invitationToken).digest("hex");
  const validToken = Boolean(
    invitation &&
    /^[a-f0-9]{64}$/i.test(invitation.token_hash) &&
    timingSafeEqual(Buffer.from(suppliedTokenHash, "hex"), Buffer.from(invitation.token_hash, "hex")),
  );

  const valid =
    validToken &&
    !invitationError &&
    !roleLookupError &&
    invitation &&
    intendedRole?.code === "admin" &&
    invitation.status === "pending" &&
    invitation.email.toLowerCase() === user.email.toLowerCase() &&
    new Date(invitation.expires_at).getTime() > Date.now();

  if (!valid) {
    await supabase.auth.signOut();
    return NextResponse.redirect(new URL("/login?error=invite-invalid", url.origin));
  }

  const { error: profileError } = await admin
    .from("user_profiles")
    .update({ email: user.email.toLowerCase(), account_status: "active" })
    .eq("id", user.id);

  if (profileError) {
    await supabase.auth.signOut();
    return NextResponse.redirect(new URL("/login?error=invite-activation-failed", url.origin));
  }

  const { error: roleError } = await admin.from("user_roles").upsert(
    { user_id: user.id, role_id: invitation.intended_role_id, assigned_by: null },
    { onConflict: "user_id,role_id", ignoreDuplicates: true },
  );

  if (roleError) {
    await admin.from("user_profiles").update({ account_status: "pending" }).eq("id", user.id);
    await supabase.auth.signOut();
    return NextResponse.redirect(new URL("/login?error=invite-activation-failed", url.origin));
  }

  const { error: acceptedError } = await admin
    .from("admin_invitations")
    .update({ status: "accepted", accepted_by: user.id, accepted_at: new Date().toISOString() })
    .eq("id", invitation.id)
    .eq("status", "pending");

  if (acceptedError) {
    await admin.from("user_roles").delete().eq("user_id", user.id).eq("role_id", invitation.intended_role_id);
    await admin.from("user_profiles").update({ account_status: "pending" }).eq("id", user.id);
    await supabase.auth.signOut();
    return NextResponse.redirect(new URL("/login?error=invite-activation-failed", url.origin));
  }

  const { error: auditError } = await admin.from("audit_logs").insert({
    actor_id: user.id,
    actor_email: user.email.toLowerCase(),
    action: "admin.invitation.accepted",
    resource_type: "admin_invitation",
    resource_id: invitation.id,
    outcome: "success",
    metadata: { role_id: invitation.intended_role_id },
  });

  if (auditError) {
    await admin.from("admin_invitations").update({ status: "pending", accepted_by: null, accepted_at: null }).eq("id", invitation.id);
    await admin.from("user_roles").delete().eq("user_id", user.id).eq("role_id", invitation.intended_role_id);
    await admin.from("user_profiles").update({ account_status: "pending" }).eq("id", user.id);
    await supabase.auth.signOut();
    return NextResponse.redirect(new URL("/login?error=invite-activation-failed", url.origin));
  }

  return NextResponse.redirect(new URL("/overview", url.origin));
}
