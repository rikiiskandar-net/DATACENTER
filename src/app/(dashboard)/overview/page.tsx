import { BoxIcon } from "@solar-icons/react/linear/box";
import { CloudIcon } from "@solar-icons/react/linear/cloud";
import { CodeIcon } from "@solar-icons/react/linear/code";
import { DatabaseIcon } from "@solar-icons/react/linear/database";
import { FolderIcon as ProjectsIcon } from "@solar-icons/react/bold/folder";
import { ServerIcon } from "@solar-icons/react/linear/server";
import { WidgetIcon } from "@solar-icons/react/bold-duotone/widget";
import { AddCircleIcon } from "@solar-icons/react/linear/add-circle";
import { ShieldCheckIcon } from "@solar-icons/react/bold-duotone/shield-check";
import { WorkflowIcon } from "@solar-icons/react/linear/workflow";
import { BoltIcon } from "@solar-icons/react/linear/bolt";

const metrics = [
  { label: "Registered projects", value: "0", note: "No projects connected yet", icon: ProjectsIcon },
  { label: "Infrastructure services", value: "0", note: "Waiting for integrations", icon: CloudIcon },
  { label: "Active automations", value: "0", note: "No workflows configured", icon: BoltIcon },
  { label: "Security events", value: "0", note: "Audit pipeline initializing", icon: ShieldCheckIcon },
];

export default function Home() {
  return (
    <main className="content">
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
            <div className="metric-top"><span>{label}</span><span className="metric-icon"><Icon size={18} secondaryColor="var(--primary)" secondaryOpacity={0.35} /></span></div>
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
              <div className="project-symbol"><CodeIcon size={18} /></div>
              <div className="project-info"><div className="project-name">Project registry</div><div className="project-meta">Connect GitHub, Vercel, and other services here</div></div>
              <span className="project-state">Ready</span>
            </div>
            <div className="project-row">
              <div className="project-symbol"><DatabaseIcon size={18} /></div>
              <div className="project-info"><div className="project-name">Data services</div><div className="project-meta">Database connections will appear here</div></div>
              <span className="project-state">Ready</span>
            </div>
          </div>
          <div className="empty-note">No external services are connected yet. This overview currently displays foundation placeholders, not live infrastructure telemetry.</div>
        </section>

        <section className="panel">
          <div className="panel-heading">
            <div><h2 className="panel-title">Recent activity</h2><div className="panel-subtitle">Platform events and operations</div></div>
            <BoltIcon size={18} color="var(--subtle)" />
          </div>
          <div className="activity-list">
            <div className="activity-item"><span className="activity-marker" /><div className="activity-copy"><strong>Core database foundation</strong> established in Supabase.<div className="activity-time">Foundation milestone</div></div></div>
            <div className="activity-item"><span className="activity-marker" /><div className="activity-copy"><strong>Authentication schema foundation</strong> prepared in Supabase.<div className="activity-time">Authentication milestone</div></div></div>
            <div className="activity-item"><span className="activity-marker" /><div className="activity-copy"><strong>Frontend foundation</strong> initialized on a feature branch.<div className="activity-time">Development milestone</div></div></div>
          </div>
        </section>
      </div>
    </main>
  );
}
