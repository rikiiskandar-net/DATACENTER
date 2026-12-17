import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { PageContainer } from "@/components/content/page-container";
import { PageHeader } from "@/components/content/page-header";
import { PageSection } from "@/components/content/page-section";
import { hasPermission, requirePermission } from "@/lib/auth/authorization";
import { createAdminClient } from "@/lib/supabase/admin";
import { inviteAdmin } from "./actions";
import { UsersTables } from "./users-tables";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Users");
  return { title: `${t("title")} | DATACENTER`, robots: { index: false, follow: false } };
}

type Params = Promise<{ notice?: string; error?: string }>;
type Role = { name: string };
const arr = <T,>(value: T | T[] | null | undefined): T[] =>
  value == null ? [] : Array.isArray(value) ? value : [value];

export default async function UsersPage({ searchParams }: { searchParams: Params }) {
  await requirePermission("users.read");
  const [t, common] = await Promise.all([getTranslations("Users"), getTranslations("Common")]);
  const canManage = await hasPermission("users.manage");
  const params = await searchParams;
  const admin = createAdminClient();

  const [{ data: auth, error: authError }, { data: profiles, error: profileError }, { data: assignments, error: roleError }, { data: invitations, error: invitationError }] =
    await Promise.all([
      admin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
      admin.from("user_profiles").select("id,display_name,email,account_status,created_at").order("created_at", { ascending: false }),
      admin.from("user_roles").select("user_id,roles!inner(code,name)"),
      admin.from("admin_invitations").select("id,email,status,expires_at,created_at").order("created_at", { ascending: false }).limit(100),
    ]);

  if (authError || profileError || roleError || invitationError) {
    throw new Error("Admin data could not be loaded. Check server-side Supabase access.");
  }

  const roleMap = new Map<string, string[]>();
  for (const assignment of assignments ?? []) {
    roleMap.set(assignment.user_id, [
      ...(roleMap.get(assignment.user_id) ?? []),
      ...arr(assignment.roles as Role | Role[] | null).map((role) => role.name),
    ]);
  }

  const authMap = new Map(auth.users.map((user) => [user.id, user]));
  const users = (profiles ?? []).map((profile) => {
    const authUser = authMap.get(profile.id);
    return {
      id: profile.id,
      display_name: profile.display_name,
      email: profile.email,
      account_status: profile.account_status,
      created_at: profile.created_at,
      role_names: roleMap.get(profile.id) ?? [],
      auth_email: authUser?.email ?? null,
      banned: Boolean(authUser?.banned_until),
    };
  });

  const errors: Record<string, string> = {
    "invalid-email": t("invalidEmail"), "lookup-failed": t("lookupFailed"),
    "user-exists": t("userExists"), "invite-pending": t("invitePending"),
    "role-unavailable": t("roleUnavailable"), "invite-create-failed": t("inviteCreateFailed"),
    "site-url-missing": t("siteUrlMissing"), "invite-send-failed": t("inviteSendFailed"),
    "invalid-target": t("invalidTarget"), "protected-account": t("protectedAccount"),
    "role-update-failed": t("roleUpdateFailed"), "role-update-partial": t("roleUpdatePartial"),
    "deactivate-failed": t("deactivateFailed"), "deactivate-partial": t("deactivatePartial"),
    "invalid-invitation": t("invalidInvitation"), "invitation-not-pending": t("invitationNotPending"),
    "revoke-failed": t("revokeFailed"),
  };
  const notices: Record<string, string> = {
    invited: t("invited"), "role-updated": t("roleUpdated"),
    deactivated: t("deactivated"), "invitation-revoked": t("invitationRevoked"),
  };

  return (
    <PageContainer className="users-page">
      <PageHeader eyebrow={t("eyebrow")} title={t("title")} description={t("description")}
        actions={<Link className="ui-button ui-button-outline" href="/overview">{common("backToOverview")}</Link>} />
      {params.error ? <div className="admin-alert admin-alert-error" role="alert">{errors[params.error] ?? t("operationFailed")}</div> : null}
      {params.notice ? <div className="admin-alert admin-alert-success" role="status">{notices[params.notice] ?? t("operationCompleted")}</div> : null}
      {canManage ? (
        <PageSection title={t("inviteTitle")} description={t("inviteDescription")}>
          <form action={inviteAdmin} className="admin-invite-form">
            <label className="admin-field"><span>{common("email")}</span><input className="ui-input" name="email" type="email" placeholder="admin@example.com" autoComplete="email" required /></label>
            <div className="admin-role-fixed"><span>{t("assignedRole")}</span><strong>{t("adminRole")}</strong></div>
            <button className="ui-button ui-button-primary" type="submit">{t("sendInvitation")}</button>
          </form>
        </PageSection>
      ) : null}
      <PageSection title={t("accounts")} description={t("accountsDescription")}>
        <UsersTables users={users} invitations={invitations ?? []} canManageUsers={canManage} />
      </PageSection>
    </PageContainer>
  );
}
