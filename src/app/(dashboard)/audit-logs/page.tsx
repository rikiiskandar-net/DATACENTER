import type { Metadata } from "next";
import Link from "next/link";
import { requirePermission } from "@/lib/auth/authorization";
import { createAdminClient } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Audit Logs | DATACENTER", robots: { index: false, follow: false } };

type SearchParams = Promise<{ outcome?: string; action?: string }>;

const outcomeLabels: Record<string, string> = {
  success: "Success",
  failure: "Failure",
  denied: "Denied",
};

function safeMetadata(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return "—";
  const allowedKeys = ["email", "role", "reason", "role_id"];
  const record = value as Record<string, unknown>;
  const visible = Object.fromEntries(
    allowedKeys
      .filter((key) => typeof record[key] === "string" || typeof record[key] === "number")
      .map((key) => [key, record[key]]),
  );
  return Object.keys(visible).length ? Object.entries(visible).map(([key, item]) => `${key}: ${String(item)}`).join(" · ") : "—";
}

export default async function AuditLogsPage({ searchParams }: { searchParams: SearchParams }) {
  await requirePermission("audit.read");
  const params = await searchParams;
  const outcome = ["success", "failure", "denied"].includes(params.outcome ?? "") ? params.outcome : undefined;
  const action = params.action?.trim().slice(0, 80);
  const admin = createAdminClient();

  let query = admin
    .from("audit_logs")
    .select("id,actor_email,action,resource_type,resource_id,outcome,metadata,created_at")
    .order("created_at", { ascending: false })
    .limit(100);

  if (outcome) query = query.eq("outcome", outcome);
  if (action) query = query.ilike("action", `%${action.replace(/[,%_]/g, "")}%`);

  const { data: logs, error } = await query;
  if (error) throw new Error("Audit history could not be loaded.");

  return (
    <main className="content">
      <div className="page-heading">
        <div>
          <div className="eyebrow">Security & governance</div>
          <h1 className="page-title">Audit logs</h1>
          <p className="page-description">A read-only timeline of administrative and security-sensitive operations.</p>
        </div>
        <Link className="ui-button ui-button-outline" href="/overview">Back to overview</Link>
      </div>

      <section className="ui-card admin-table-card">
        <div className="ui-card-header">
          <h2 className="ui-card-title">Activity history</h2>
          <p className="ui-card-description">Showing the latest {logs?.length ?? 0} events, up to 100 records. Audit entries cannot be edited or deleted.</p>
        </div>
        <div className="ui-card-content">
          <form className="audit-filter-form" method="get">
            <label className="admin-field">
              <span>Action contains</span>
              <input className="ui-input" name="action" defaultValue={action ?? ""} placeholder="e.g. admin.invitation" />
            </label>
            <label className="admin-field">
              <span>Outcome</span>
              <select className="ui-input" name="outcome" defaultValue={outcome ?? ""}>
                <option value="">All outcomes</option>
                <option value="success">Success</option>
                <option value="failure">Failure</option>
                <option value="denied">Denied</option>
              </select>
            </label>
            <button className="ui-button ui-button-primary" type="submit">Apply filters</button>
            <Link className="ui-button ui-button-ghost" href="/audit-logs">Reset</Link>
          </form>
          <div className="ui-table-wrap audit-table-wrap">
            <table className="ui-table">
              <thead><tr><th className="ui-table-head">Time</th><th className="ui-table-head">Actor</th><th className="ui-table-head">Action</th><th className="ui-table-head">Resource</th><th className="ui-table-head">Outcome</th><th className="ui-table-head">Context</th></tr></thead>
              <tbody>
                {(logs ?? []).map((log) => (
                  <tr key={log.id}>
                    <td className="ui-table-cell audit-time"><time dateTime={log.created_at}>{new Date(log.created_at).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" })}</time></td>
                    <td className="ui-table-cell">{log.actor_email ?? "System / unknown"}</td>
                    <td className="ui-table-cell"><code className="audit-action">{log.action}</code></td>
                    <td className="ui-table-cell">{log.resource_type}{log.resource_id ? <span className="audit-resource-id"> · {log.resource_id}</span> : ""}</td>
                    <td className="ui-table-cell"><span className={`ui-badge ${log.outcome === "success" ? "ui-badge-success" : log.outcome === "denied" ? "ui-badge-warning" : "ui-badge-danger"}`}>{outcomeLabels[log.outcome] ?? log.outcome}</span></td>
                    <td className="ui-table-cell audit-context">{safeMetadata(log.metadata)}</td>
                  </tr>
                ))}
                {(!logs || logs.length === 0) && <tr><td className="ui-table-cell" colSpan={6}>No audit events match these filters.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </main>
  );
}
