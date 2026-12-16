import type { Metadata } from "next";
import Link from "next/link";
import { CloudIcon } from "@solar-icons/react/linear/cloud";
import { CodeIcon } from "@solar-icons/react/linear/code";
import { DatabaseIcon } from "@solar-icons/react/linear/database";
import { ClipboardListIcon } from "@solar-icons/react/linear/clipboard-list";
import { AddCircleIcon } from "@solar-icons/react/linear/add-circle";
import { ShieldCheckIcon } from "@solar-icons/react/bold-duotone/shield-check";
import { UsersGroupRoundedIcon } from "@solar-icons/react/bold/users-group-rounded";
import { WidgetIcon } from "@solar-icons/react/bold-duotone/widget";
import { PageContainer } from "@/components/content/page-container";
import { PageHeader } from "@/components/content/page-header";
import { PageSection } from "@/components/content/page-section";

export const metadata: Metadata = {
  title: "Overview | DATACENTER",
  robots: { index: false, follow: false },
};

const readiness = [
  {
    label: "Identity & access",
    value: "Enabled",
    tone: "blue",
    detail: "Email authentication and role-based access are active.",
    state: "ready",
    icon: <ShieldCheckIcon size={20} />,
  },
  {
    label: "Admin management",
    value: "Available",
    tone: "green",
    detail: "Invite administrators and manage account access.",
    state: "ready",
    icon: <UsersGroupRoundedIcon size={20} />,
    href: "/users",
  },
  {
    label: "Audit trail",
    value: "Protected",
    tone: "yellow",
    detail: "Security-sensitive actions are recorded in a read-only log.",
    state: "ready",
    icon: <ClipboardListIcon size={20} />,
    href: "/audit-logs",
  },
  {
    label: "Project connections",
    value: "Not connected",
    tone: "yellow",
    detail: "Connect your first application when the project module is ready.",
    state: "pending",
    icon: <CodeIcon size={20} />,
  },
];

const modules = [
  { label: "Projects", detail: "Applications, repositories, and deployments", icon: <CodeIcon size={18} />, state: "Coming next", tone: "blue" },
  { label: "Infrastructure", detail: "Cloud resources and service inventory", icon: <CloudIcon size={18} />, state: "Planned", tone: "green" },
  { label: "Databases", detail: "Database connections and health", icon: <DatabaseIcon size={18} />, state: "Planned", tone: "yellow" },
];

export default function OverviewPage() {
  return (
    <PageContainer className="overview-page">
      <PageHeader
        eyebrow="Command overview"
        title="Welcome to your command center."
        description="A single workspace for the systems, services, and operations you manage."
        actions={
          <Link className="ui-button ui-button-primary ui-button-md" href="/users">
            <AddCircleIcon size={16} />
            Manage access
          </Link>
        }
      />

      <section className="overview-hero" aria-labelledby="overview-hero-title">
        <div className="overview-hero-copy">
          <span className="overview-live-label"><span /> Workspace foundation active</span>
          <h2 id="overview-hero-title">Your digital workspace starts here.</h2>
          <p>
            Your authentication, access policies, and audit foundation are in place.
            The next step is bringing your projects and services into one view.
          </p>
          <div className="overview-hero-actions">
            <Link className="ui-button ui-button-primary ui-button-md" href="/users">
              <UsersGroupRoundedIcon size={16} />
              Manage administrators
            </Link>
            <Link className="ui-button ui-button-outline ui-button-md" href="/audit-logs">
              View audit history
            </Link>
          </div>
        </div>
        <div className="overview-hero-visual" aria-hidden="true">
          <div className="overview-orbit overview-orbit-outer" />
          <div className="overview-orbit overview-orbit-inner" />
          <div className="overview-core"><WidgetIcon size={31} /></div>
          <span className="overview-orbit-node overview-node-one"><ShieldCheckIcon size={17} /></span>
          <span className="overview-orbit-node overview-node-two"><DatabaseIcon size={17} /></span>
          <span className="overview-orbit-node overview-node-three"><CloudIcon size={17} /></span>
        </div>
      </section>

      <PageSection
        title="Workspace readiness"
        description="Current product capabilities — not live infrastructure telemetry."
        action={<span className="overview-section-caption">4 foundation areas</span>}
      >
        <div className="overview-readiness-grid">
          {readiness.map((item) => {
            const content = (
              <>
                <span className={`overview-status-icon overview-status-${item.state} accent-${item.tone}`}>{item.icon}</span>
                <span className="overview-status-copy">
                  <span className="overview-status-label">{item.label}</span>
                  <strong className={`text-accent-${item.tone}`}>{item.value}</strong>
                  <span className="overview-status-note">{item.detail}</span>
                </span>
                {item.href ? <span className="overview-status-arrow" aria-hidden="true">↗</span> : null}
              </>
            );
            return item.href ? (
              <Link className="overview-status-card overview-status-card-link" href={item.href} key={item.label}>
                {content}
              </Link>
            ) : (
              <div className="overview-status-card" key={item.label}>{content}</div>
            );
          })}
        </div>
      </PageSection>

      <div className="overview-lower-grid">
        <PageSection
          title="Your next steps"
          description="A practical sequence to bring your workspace online."
          action={<span className="overview-section-caption">Getting started</span>}
        >
          <div className="overview-steps">
            <div className="overview-step">
              <span className="overview-step-number accent-blue">01</span>
              <div><strong>Review administrator access</strong><p>Confirm who can access and operate DATACENTER.</p></div>
              <Link href="/users" aria-label="Open admin management">Open</Link>
            </div>
            <div className="overview-step">
              <span className="overview-step-number accent-green">02</span>
              <div><strong>Inspect the audit history</strong><p>Review security-sensitive changes and account events.</p></div>
              <Link href="/audit-logs" aria-label="Open audit logs">Open</Link>
            </div>
            <div className="overview-step overview-step-pending">
              <span className="overview-step-number accent-yellow">03</span>
              <div><strong>Connect your first project</strong><p>Project registration is the next workspace module to build.</p></div>
              <span className="overview-coming-soon">Coming next</span>
            </div>
          </div>
        </PageSection>

        <PageSection
          title="Platform modules"
          description="The wider operations workspace."
          action={<span className="overview-section-caption">Roadmap</span>}
        >
          <div className="overview-module-list">
            {modules.map((module) => (
              <div className="overview-module-row" key={module.label}>
                <span className={`overview-module-icon accent-${module.tone}`}>{module.icon}</span>
                <span className="overview-module-meta"><strong>{module.label}</strong><span>{module.detail}</span></span>
                <span className="overview-module-state">{module.state}</span>
              </div>
            ))}
          </div>
          <div className="overview-module-footnote">
            Modules will become available as their integrations, permissions, and operational workflows are implemented.
          </div>
        </PageSection>
      </div>
    </PageContainer>
  );
}
