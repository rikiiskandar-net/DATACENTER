"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { DataTable, type DataTableColumn } from "@/components/content/data-table";
import { changeAdminRole, deactivateAdmin, revokeInvitation } from "./actions";

type User = { id: string; display_name: string | null; email: string | null; account_status: string; created_at: string; role_names: string[]; auth_email: string | null; banned: boolean };
type Invitation = { id: string; email: string; status: string; expires_at: string; created_at: string };

export function UsersTables({ users, invitations, canManageUsers }: { users: User[]; invitations: Invitation[]; canManageUsers: boolean }) {
  const [inviteFilter, setInviteFilter] = useState("");
  const t = useTranslations("Users");
  const common = useTranslations("Common");
  const locale = useLocale();

  const userColumns: DataTableColumn<User>[] = [
    { id: "account", header: common("account"), sortable: true, sortValue: (row) => row.display_name || row.email || row.auth_email, searchValue: (row) => [row.display_name, row.email, row.auth_email].join(" "), exportValue: (row) => row.email || row.auth_email || "", render: (row) => <div className="admin-account"><strong>{row.display_name || t("unnamedUser")}</strong><span>{row.email || row.auth_email || "—"}</span></div> },
    { id: "role", header: common("role"), sortable: true, sortValue: (row) => row.role_names.join(", "), searchValue: (row) => row.role_names.join(" "), render: (row) => row.role_names.some((role) => ["Super Admin", "super_admin"].includes(role)) ? <Badge variant="info">{t("superAdminLabel")}</Badge> : row.role_names.some((role) => ["Admin", "admin"].includes(role)) ? <Badge variant="success">{t("adminRole")}</Badge> : <Badge>{t("noRole")}</Badge> },
    { id: "status", header: common("status"), sortable: true, sortValue: (row) => row.banned || row.account_status === "suspended" ? "Suspended" : row.account_status === "active" ? "Active" : "Pending", render: (row) => <Badge variant={row.banned || row.account_status === "suspended" ? "danger" : row.account_status === "active" ? "success" : "warning"}>{row.banned || row.account_status === "suspended" ? t("suspended") : row.account_status === "active" ? t("active") : t("pending")}</Badge> },
    { id: "created", header: common("created"), sortable: true, sortValue: (row) => row.created_at, render: (row) => <time dateTime={row.created_at}>{new Date(row.created_at).toLocaleDateString(locale === "id" ? "id-ID" : "en-US", { timeZone: "Asia/Jakarta" })}</time> },
    { id: "actions", header: common("actions"), render: (row) => {
      const isSuperAdmin = row.role_names.some((role) => ["Super Admin", "super_admin"].includes(role));
      const isAdmin = row.role_names.some((role) => ["Admin", "admin"].includes(role));
      const active = row.account_status === "active" && !row.banned;
      if (!canManageUsers) return <span className="admin-protected">{common("readOnly")}</span>;
      if (isSuperAdmin) return <span className="admin-protected">{common("protected")}</span>;
      if (active && isAdmin) return <form action={deactivateAdmin}><input type="hidden" name="userId" value={row.id} /><button className="ui-button ui-button-danger ui-button-sm">{t("deactivate")}</button></form>;
      if (active && row.auth_email) return <form action={changeAdminRole}><input type="hidden" name="userId" value={row.id} /><button className="ui-button ui-button-outline ui-button-sm">{t("grantAdmin")}</button></form>;
      return <span className="admin-protected">{row.banned ? t("accessSuspended") : t("pendingIdentity")}</span>;
    } },
  ];

  const inviteColumns: DataTableColumn<Invitation>[] = [
    { id: "email", header: common("email"), sortable: true, sortValue: (row) => row.email, render: (row) => row.email },
    { id: "role", header: common("role"), render: () => t("adminRole") },
    { id: "status", header: common("status"), sortable: true, sortValue: (row) => row.status, render: (row) => <Badge variant={row.status === "pending" ? "warning" : row.status === "accepted" ? "success" : "default"}>{row.status === "pending" ? t("pending") : row.status === "accepted" ? t("accepted") : row.status === "revoked" ? t("revoked") : row.status === "expired" ? t("expired") : row.status}</Badge> },
    { id: "expires", header: common("expires"), sortable: true, sortValue: (row) => row.expires_at, render: (row) => new Date(row.expires_at).toLocaleDateString(locale === "id" ? "id-ID" : "en-US", { timeZone: "Asia/Jakarta" }) },
    { id: "action", header: common("actions"), render: (row) => canManageUsers && row.status === "pending" ? <form action={revokeInvitation}><input type="hidden" name="invitationId" value={row.id} /><button className="ui-button ui-button-outline ui-button-sm">{t("revoke")}</button></form> : "—" },
  ];

  return (
    <>
      <DataTable ariaLabel={t("accountsAria")} rows={users} columns={userColumns} getRowId={(row) => row.id} searchPlaceholder={t("searchAccounts")} emptyTitle={t("noAccounts")} emptyDescription={t("noAccountsDescription")} />
      <div className="admin-invitation-filter">
        <label className="dc-filter-control"><span className="sr-only">{t("invitationStatuses")}</span><select aria-label={t("invitationStatuses")} value={inviteFilter} onChange={(event) => setInviteFilter(event.target.value)}><option value="">{t("allInvitations")}</option>{["pending", "accepted", "revoked", "expired"].map((status) => <option key={status} value={status}>{t(status)}</option>)}</select></label>
      </div>
      <DataTable ariaLabel={t("invitationsAria")} rows={invitations.filter((row) => !inviteFilter || row.status === inviteFilter)} columns={inviteColumns} getRowId={(row) => row.id} searchPlaceholder={t("searchInvitations")} emptyTitle={t("noInvitations")} emptyDescription={t("noInvitationsDescription")} />
    </>
  );
}
