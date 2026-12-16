import { BoxIcon } from "@solar-icons/react/linear/box";
import { CloudIcon } from "@solar-icons/react/linear/cloud";
import { CodeIcon } from "@solar-icons/react/linear/code";
import { DatabaseIcon } from "@solar-icons/react/linear/database";
import { FolderIcon } from "@solar-icons/react/linear/folder";
import { ServerIcon } from "@solar-icons/react/linear/server";
import { WidgetIcon } from "@solar-icons/react/linear/widget";
import { AddCircleIcon } from "@solar-icons/react/linear/add-circle";
import { ShieldCheckIcon } from "@solar-icons/react/linear/shield-check";
import { WorkflowIcon } from "@solar-icons/react/linear/workflow";
import { BoltIcon } from "@solar-icons/react/linear/bolt";
import { ThemeToggle } from "@/components/theme-toggle";
import { CommandPalette } from "@/components/command-palette";
import { signOut } from "@/app/(auth)/login/actions";

const navigation = [
  { label: "Overview", icon: WidgetIcon, active: true },
  { label: "Admin Management", icon: ShieldCheckIcon, href: "/users" },
  { label: "Projects", icon: FolderIcon },
  { label: "Infrastructure", icon: CloudIcon },
  { label: "Databases", icon: DatabaseIcon },
  { label: "Files", icon: ServerIcon },
  { label: "Monitoring", icon: WidgetIcon },
  { label: "Automation", icon: WorkflowIcon },
  { label: "Integrations", icon: BoxIcon },
  { label: "Security", icon: ShieldCheckIcon },
];

const metrics = [
  { label: "Registered projects", value: "0", note: "No projects connected yet", icon: FolderIcon },
  { label: "Infrastructure services", value: "0", note: "Waiting for integrations", icon: CloudIcon },
  { label: "Active automations", value: "0", note: "No workflows configured", icon: BoltIcon },
  { label: "Security events", value: "0", note: "Audit pipeline initializing", icon: ShieldCheckIcon },
];

export default function Home() {
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">D</div>
          <div><div className="brand-name">DATACENTER</div><span className="brand-caption">OPERATIONS PLATFORM</span></div>
        </div>
        <div className="nav-label">Workspace</div>
        <nav className="nav-list" aria-label="Main navigation">
          {navigation.map(({ label, icon: Icon, active }) => (
            <a className={`nav-link${active ? " active" : ""}`} href="#" key={label} aria-current={active ? "page" : undefined}>
              <Icon size={17} strokeWidth={1.8} /><span>{label}</span>
            </a>
          ))}
        </nav>
        <div className="nav-label">Administration</div>
        <nav className="nav-list" aria-label="Administration navigation">
          <a className="nav-link" href="/users"><ShieldCheckIcon size={17} strokeWidth={1.8} /><span>Admin Management</span></a>
          <a className="nav-link" href="#"><BoltIcon size={17} strokeWidth={1.8} /><span>Audit Logs</span></a>
          <a className="nav-link" href="#"><CodeIcon size={17} strokeWidth={1.8} /><span>Command Center</span></a>
        </nav>
        <div className="sidebar-bottom">
          <div className="system-status"><span className="status-dot" /><span>Platform foundation ready</span></div>
          <div className="user-mini">
            <div className="avatar">R</div>
            <div><div className="user-name">Super Administrator</div><div className="user-role">SUPER ADMIN</div></div>
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumb">Workspace <span aria-hidden="true">/</span> <strong>Overview</strong></div>
          <div className="topbar-actions">
            <CommandPalette />
            <ThemeToggle />
            <form action={signOut}><button className="ui-button ui-button-ghost" type="submit">Sign out</button></form>
            <button className="icon-button" type="button" aria-label="Notifications"><BoltIcon size={17} /></button>
          </div>
        </header>

        <section className="content">
          <div className="page-heading">
            <div>
              <div className="eyebrow">Command overview</div>
              <h1 className="page-title">Good to see you.</h1>
              <p className="page-description">Your digital operations, gathered in one place.</p>
            </div>
            <button className="primary-button" type="button"><AddCircleIcon size={15} /> Connect a project</button>
          </div>

          <div className="metric-grid">
            {metrics.map(({ label, value, note, icon: Icon }) => (
              <article className="panel" key={label}>
                <div className="metric-top"><span>{label}</span><span className="metric-icon"><Icon size={17} /></span></div>
                <div className="metric-value">{value}</div>
                <div className="metric-foot">{note}</div>
              </article>
            ))}
          </div>

          <div className="workspace-grid">
            <section className="panel">
              <div className="panel-heading">
                <div><h2 className="panel-title">Connected projects</h2><div className="panel-subtitle">Your registered applications and services</div></div>
                <span className="pill">Foundation stage</span>
              </div>
              <div className="project-list">
                <div className="project-row">
                  <div className="project-symbol"><CodeIcon size={17} /></div>
                  <div className="project-info"><div className="project-name">Project registry</div><div className="project-meta">Connect GitHub, Vercel, and other services here</div></div>
                  <span className="project-state">Ready</span>
                </div>
                <div className="project-row">
                  <div className="project-symbol"><DatabaseIcon size={17} /></div>
                  <div className="project-info"><div className="project-name">Data services</div><div className="project-meta">Database connections will appear here</div></div>
                  <span className="project-state">Ready</span>
                </div>
              </div>
              <div className="empty-note">No external services are connected yet. This overview currently displays foundation placeholders, not live infrastructure telemetry.</div>
            </section>

            <section className="panel">
              <div className="panel-heading">
                <div><h2 className="panel-title">Recent activity</h2><div className="panel-subtitle">Platform events and operations</div></div>
                <BoltIcon size={17} color="var(--subtle)" />
              </div>
              <div className="activity-list">
                <div className="activity-item"><span className="activity-marker" /><div className="activity-copy"><strong>Core database foundation</strong> established in Supabase.<div className="activity-time">Foundation milestone</div></div></div>
                <div className="activity-item"><span className="activity-marker" /><div className="activity-copy"><strong>Authentication schema foundation</strong> prepared in Supabase.<div className="activity-time">Authentication milestone</div></div></div>
                <div className="activity-item"><span className="activity-marker" /><div className="activity-copy"><strong>Frontend foundation</strong> initialized on a feature branch.<div className="activity-time">Development milestone</div></div></div>
              </div>
            </section>
          </div>
        </section>
      </main>
    </div>
  );
}
