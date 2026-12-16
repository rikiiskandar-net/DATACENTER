import { Button } from "@heroui/react";
import { CloudIcon } from "@solar-icons/react/linear/cloud";
import { CodeIcon } from "@solar-icons/react/linear/code";
import { DatabaseIcon } from "@solar-icons/react/linear/database";
import { FolderIcon as ProjectsIcon } from "@solar-icons/react/bold/folder";
import { AddCircleIcon } from "@solar-icons/react/linear/add-circle";
import { ShieldCheckIcon } from "@solar-icons/react/bold-duotone/shield-check";
import { BoltIcon } from "@solar-icons/react/linear/bolt";
import { MetricCard } from "@/components/content/metric-card";
import { PageContainer } from "@/components/content/page-container";
import { PageHeader } from "@/components/content/page-header";
import { PageSection } from "@/components/content/page-section";

const metrics = [
  { label: "Registered projects", value: "0", note: "No projects connected yet", icon: <ProjectsIcon size={18} /> },
  { label: "Infrastructure services", value: "0", note: "Waiting for integrations", icon: <CloudIcon size={18} /> },
  { label: "Active automations", value: "0", note: "No workflows configured", icon: <BoltIcon size={18} /> },
  { label: "Security events", value: "0", note: "Audit pipeline initializing", icon: <ShieldCheckIcon size={18} /> },
];

export default function Home() {
  return (
    <PageContainer>
      <PageHeader
        eyebrow="Command overview"
        title="Good to see you."
        description="Your digital operations, gathered in one place."
        actions={
          <Button variant="primary" size="md" isDisabled>
            <AddCircleIcon size={16} />
            Connect a project
          </Button>
        }
      />

      <div className="metric-grid">
        {metrics.map((metric) => (
          <MetricCard key={metric.label} {...metric} />
        ))}
      </div>

      <div className="workspace-grid">
        <PageSection
          title="Connected projects"
          description="Your registered applications and services"
          action={<span className="pill">Foundation stage</span>}
        >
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
        </PageSection>

        <PageSection
          title="Recent activity"
          description="Platform events and operations"
          action={<BoltIcon size={18} color="var(--subtle)" />}
        >
          <div className="activity-list">
            <div className="activity-item"><span className="activity-marker" /><div className="activity-copy"><strong>Core database foundation</strong> established in Supabase.<div className="activity-time">Foundation milestone</div></div></div>
            <div className="activity-item"><span className="activity-marker" /><div className="activity-copy"><strong>Authentication schema foundation</strong> prepared in Supabase.<div className="activity-time">Authentication milestone</div></div></div>
            <div className="activity-item"><span className="activity-marker" /><div className="activity-copy"><strong>Frontend foundation</strong> initialized on a feature branch.<div className="activity-time">Development milestone</div></div></div>
          </div>
        </PageSection>
      </div>
    </PageContainer>
  );
}
