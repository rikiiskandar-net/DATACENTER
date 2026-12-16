import type { Metadata } from "next";
import Link from "next/link";
import { hasPermission, requirePermission } from "@/lib/auth/authorization";
import { createAdminClient } from "@/lib/supabase/admin";
import { inviteAdmin, changeAdminRole, deactivateAdmin, revokeInvitation } from "./actions";

export const metadata: Metadata = { title: "Admin Management | DATACENTER", robots: { index: false, follow: false } };

type SearchParams = Promise<{ notice?: string; error?: string }>;

type RoleItem = { name: string };
function asRelationArray<T>(relation: T | T[] | null | undefined): T[] {
  return relation == null ? [] : Array.isArray(relation) ? relation : [relation];
}

const errorMessages: Record<string, string> = {
  "invalid-email": "Masukkan alamat email yang valid.",
  "lookup-failed": "Data akun tidak dapat diperiksa. Coba lagi.",
  "user-exists": "Email tersebut sudah terdaftar.",
  "invite-pending": "Undangan aktif untuk email tersebut sudah ada.",
  "role-unavailable": "Role Admin belum tersedia.",
  "invite-create-failed": "Undangan tidak dapat dibuat.",
  "site-url-missing": "NEXT_PUBLIC_SITE_URL belum dikonfigurasi.",
  "invite-send-failed": "Email undangan gagal dikirim. Undangan dibatalkan.",
  "invalid-target": "Target akun tidak valid atau tidak boleh mengubah akun sendiri.",
  "protected-account": "Akun Super Admin dilindungi dan tidak dapat diubah dari modul ini.",
  "role-update-failed": "Perubahan role gagal.",
  "role-update-partial": "Role Admin ditambahkan, tetapi role lama gagal dibersihkan. Periksa data akun.",
  "deactivate-failed": "Akun gagal dinonaktifkan.",
  "deactivate-partial": "Profil dinonaktifkan, tetapi sesi Auth gagal diblokir. Periksa Supabase Auth.",
  "invalid-invitation": "Undangan tidak valid.",
  "invitation-not-pending": "Undangan tidak lagi berstatus pending.",
  "revoke-failed": "Undangan gagal dicabut.",
};

const noticeMessages: Record<string, string> = {
  invited: "Undangan admin berhasil dikirim.",
  "role-updated": "Role akun berhasil diperbarui.",
  deactivated: "Akun berhasil dinonaktifkan.",
  "invitation-revoked": "Undangan berhasil dicabut.",
};

export default async function UsersPage({ searchParams }: { searchParams: SearchParams }) {
  await requirePermission("users.read");
  const canManageUsers = await hasPermission("users.manage");
  const params = await searchParams;
  const admin = createAdminClient();

  const [{ data: authData, error: authError }, { data: profiles, error: profilesError }, { data: assignments, error: assignmentsError }, { data: invitations, error: invitationsError }] = await Promise.all([
    admin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
    admin.from("user_profiles").select("id,display_name,email,account_status,created_at").order("created_at", { ascending: false }),
    admin.from("user_roles").select("user_id,roles!inner(code,name)"),
    admin.from("admin_invitations").select("id,email,status,expires_at,created_at").order("created_at", { ascending: false }).limit(50),
  ]);

  if (authError || profilesError || assignmentsError || invitationsError) {
    throw new Error("Admin data could not be loaded. Check the server-only Supabase secret key and database access.");
  }

  const authUsers = authData.users;
  const roleMap = new Map<string, string[]>();
  for (const assignment of assignments ?? []) {
    roleMap.set(assignment.user_id, [...(roleMap.get(assignment.user_id) ?? []), ...asRelationArray(assignment.roles as RoleItem | RoleItem[] | null).map((role) => role.name)]);
  }

  const authById = new Map(authUsers.map((user) => [user.id, user]));
  return (
    <main className="content">
      <div className="page-heading">
        <div>
          <div className="eyebrow">Access control</div>
          <h1 className="page-title">Admin management</h1>
          <p className="page-description">Manage administrator access, invitations, and account status.</p>
        </div>
        <Link className="ui-button ui-button-outline" href="/overview">Back to overview</Link>
      </div>

      {params.error && <div className="admin-alert admin-alert-error" role="alert">{errorMessages[params.error] ?? "Operation failed."}</div>}
      {params.notice && <div className="admin-alert admin-alert-success" role="status">{noticeMessages[params.notice] ?? "Operation completed."}</div>}

      {canManageUsers && <section className="ui-card admin-invite-card">
        <div className="ui-card-header">
          <h2 className="ui-card-title">Invite an administrator</h2>
          <p className="ui-card-description">An invitation expires after seven days. The invited person receives the Admin role only after accepting the verified email invitation.</p>
        </div>
        <div className="ui-card-content">
          <form action={inviteAdmin} className="admin-invite-form">
            <label className="admin-field">
              <span>Email address</span>
              <input className="ui-input" name="email" type="email" placeholder="admin@example.com" autoComplete="email" required />
            </label>
            <div className="admin-role-fixed"><span>Assigned role</span><strong>Admin</strong></div>
            <button className="ui-button ui-button-primary" type="submit">Send invitation</button>
          </form>
        </div>
      </section>}

      <section className="ui-card admin-table-card">
        <div className="ui-card-header">
          <h2 className="ui-card-title">Accounts</h2>
          <p className="ui-card-description">Account access is enforced on the server. Super Admin accounts are protected from changes here.</p>
        </div>
        <div className="ui-card-content admin-table-content">
          <div className="ui-table-wrap">
            <table className="ui-table">
              <thead><tr><th className="ui-table-head">Account</th><th className="ui-table-head">Role</th><th className="ui-table-head">Status</th><th className="ui-table-head">Actions</th></tr></thead>
              <tbody>
                {(profiles ?? []).map((profile) => {
                  const authUser = authById.get(profile.id);
                  const roleNames = roleMap.get(profile.id) ?? [];
                  const isSuperAdmin = roleNames.includes("Super Admin") || roleNames.includes("super_admin");
                  const isAdmin = roleNames.includes("Admin") || roleNames.includes("admin");
                  const accountActive = profile.account_status === "active" && !authUser?.banned_until;
                  const statusLabel = accountActive ? "Active" : profile.account_status === "suspended" || authUser?.banned_until ? "Suspended" : "Pending";
                  return (
                    <tr key={profile.id}>
                      <td className="ui-table-cell"><div className="admin-account-name">{profile.display_name || "Unnamed user"}</div><div className="admin-account-email">{profile.email ?? authUser?.email ?? "—"}</div></td>
                      <td className="ui-table-cell">{isSuperAdmin ? <span className="ui-badge ui-badge-info">Super Admin</span> : isAdmin ? <span className="ui-badge ui-badge-success">Admin</span> : <span className="ui-badge ui-badge-default">No role</span>}</td>
                      <td className="ui-table-cell"><span className={`ui-badge ${accountActive ? "ui-badge-success" : "ui-badge-warning"}`}>{statusLabel}</span></td>
                      <td className="ui-table-cell">
                        {!canManageUsers ? <span className="admin-protected">Read only</span> : isSuperAdmin ? <span className="admin-protected">Protected</span> : accountActive && isAdmin ? (
                          <form action={deactivateAdmin}><input type="hidden" name="userId" value={profile.id} /><button className="ui-button ui-button-danger ui-button-sm" type="submit">Deactivate</button></form>
                        ) : accountActive && authUser ? (
                          <form action={changeAdminRole}><input type="hidden" name="userId" value={profile.id} /><button className="ui-button ui-button-outline ui-button-sm" type="submit">Grant Admin</button></form>
                        ) : <span className="admin-protected">{statusLabel === "Suspended" ? "Access suspended" : "Pending identity"}</span>}
                      </td>
                    </tr>
                  );
                })}
                {(!profiles || profiles.length === 0) && <tr><td className="ui-table-cell" colSpan={4}>No accounts found.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="ui-card admin-table-card">
        <div className="ui-card-header">
          <h2 className="ui-card-title">Invitations</h2>
          <p className="ui-card-description">Pending invitations can be revoked before they are accepted.</p>
        </div>
        <div className="ui-card-content admin-table-content">
          <div className="ui-table-wrap">
            <table className="ui-table">
              <thead><tr><th className="ui-table-head">Email</th><th className="ui-table-head">Role</th><th className="ui-table-head">Status</th><th className="ui-table-head">Expires</th><th className="ui-table-head">Action</th></tr></thead>
              <tbody>
                {(invitations ?? []).map((invitation) => (
                  <tr key={invitation.id}>
                    <td className="ui-table-cell">{invitation.email}</td>
                    <td className="ui-table-cell">Admin</td>
                    <td className="ui-table-cell"><span className={`ui-badge ${invitation.status === "pending" ? "ui-badge-warning" : invitation.status === "accepted" ? "ui-badge-success" : "ui-badge-default"}`}>{invitation.status}</span></td>
                    <td className="ui-table-cell">{new Date(invitation.expires_at).toLocaleDateString("id-ID")}</td>
                    <td className="ui-table-cell">{canManageUsers && invitation.status === "pending" ? <form action={revokeInvitation}><input type="hidden" name="invitationId" value={invitation.id} /><button className="ui-button ui-button-outline ui-button-sm" type="submit">Revoke</button></form> : "—"}</td>
                  </tr>
                ))}
                {(!invitations || invitations.length === 0) && <tr><td className="ui-table-cell" colSpan={5}>No invitations yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </main>
  );
}
