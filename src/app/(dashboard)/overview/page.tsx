import type { Metadata } from "next";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { CloudIcon } from "@solar-icons/react/linear/cloud";
import { CodeIcon } from "@solar-icons/react/linear/code";
import { DatabaseIcon } from "@solar-icons/react/linear/database";
import { ClipboardListIcon } from "@solar-icons/react/linear/clipboard-list";
import { AddCircleIcon } from "@solar-icons/react/linear/add-circle";
import { ShieldCheckIcon } from "@solar-icons/react/linear/shield-check";
import { UsersGroupRoundedIcon } from "@solar-icons/react/linear/users-group-rounded";
import { WidgetIcon } from "@solar-icons/react/bold-duotone/widget";
import { PageContainer } from "@/components/content/page-container";
import { PageHeader } from "@/components/content/page-header";
import { PageSection } from "@/components/content/page-section";
import { MetricCard } from "@/components/content/metric-card";
import { createAdminClient } from "@/lib/supabase/admin";
import { getHoursAgoIso } from "@/lib/server/time";

export const metadata: Metadata = {
  title: "Overview | DATACENTER",
  robots: { index: false, follow: false },
};

function formatCount(value: number | null, locale: string) {
  return value === null ? "—" : new Intl.NumberFormat(locale).format(value);
}

export default async function OverviewPage() {
  const [t, locale] = await Promise.all([getTranslations("Overview"), getLocale()]);
  const admin = createAdminClient();
  const lastDay = getHoursAgoIso(24);
  const [projects, documents, websites, accounts, events] = await Promise.all([
    admin.from("projects").select("id", { count: "exact", head: true }).is("archived_at", null),
    admin.from("documents").select("id", { count: "exact", head: true }).is("deleted_at", null),
    admin.from("managed_websites").select("id", { count: "exact", head: true }).neq("status", "archived"),
    admin.from("user_profiles").select("id", { count: "exact", head: true }).eq("account_status", "active"),
    admin.from("audit_logs").select("id", { count: "exact", head: true }).gte("created_at", lastDay),
  ]);
  const analytics = [
    { label: locale === "id" ? "Project aktif" : "Active projects", value: formatCount(projects.error ? null : projects.count, locale), note: locale === "id" ? "Tidak termasuk arsip" : "Excludes archived projects", icon: <CodeIcon size={18} /> },
    { label: locale === "id" ? "Dokumen aktif" : "Active documents", value: formatCount(documents.error ? null : documents.count, locale), note: locale === "id" ? "Di luar Trash" : "Excludes Trash", icon: <ClipboardListIcon size={18} /> },
    { label: locale === "id" ? "Website dikelola" : "Managed websites", value: formatCount(websites.error ? null : websites.count, locale), note: locale === "id" ? "Website terdaftar" : "Registered websites", icon: <CloudIcon size={18} /> },
    { label: locale === "id" ? "Akun aktif" : "Active accounts", value: formatCount(accounts.error ? null : accounts.count, locale), note: locale === "id" ? "Akun administrator" : "Administrator accounts", icon: <UsersGroupRoundedIcon size={18} /> },
    { label: locale === "id" ? "Aktivitas 24 jam" : "Events in 24 hours", value: formatCount(events.error ? null : events.count, locale), note: locale === "id" ? "Dari audit log" : "From the audit log", icon: <DatabaseIcon size={18} /> },
  ];
  const readiness = [
    { label: t("identity"), value: t("enabled"), tone: "blue", detail: t("identityDetail"), state: "ready", icon: <ShieldCheckIcon size={20} /> },
    { label: t("admin"), value: t("available"), tone: "green", detail: t("adminDetail"), state: "ready", icon: <UsersGroupRoundedIcon size={20} />, href: "/users" },
    { label: t("audit"), value: t("protected"), tone: "yellow", detail: t("auditDetail"), state: "ready", icon: <ClipboardListIcon size={20} />, href: "/audit-logs" },
    { label: t("connections"), value: t("available"), tone: "green", detail: t("connectionsDetail"), state: "ready", icon: <CodeIcon size={20} />, href: "/projects" },
  ];
  const modules = [
    { label: t("projects"), detail: t("projectsDetail"), icon: <CodeIcon size={18} />, state: t("available"), tone: "blue", href: "/projects" },
    { label: t("infrastructure"), detail: t("infrastructureDetail"), icon: <CloudIcon size={18} />, state: t("planned"), tone: "green", href: undefined },
    { label: t("databases"), detail: t("databasesDetail"), icon: <DatabaseIcon size={18} />, state: t("planned"), tone: "yellow", href: undefined },
  ];

  return (
    <PageContainer className="overview-page">
      <PageHeader
        eyebrow={t("eyebrow")}
        title={t("title")}
        description={t("description")}
        actions={<Link className="ui-button ui-button-primary ui-button-md" href="/users"><AddCircleIcon size={16} />{t("manageAccess")}</Link>}
      />
      <section className="overview-hero" aria-labelledby="overview-hero-title">
        <div className="overview-hero-copy">
          <span className="overview-live-label"><span /> {t("workspaceActive")}</span>
          <h2 id="overview-hero-title">{t("heroTitle")}</h2>
          <p>{t("heroDescription")}</p>
          <div className="overview-hero-actions">
            <Link className="ui-button ui-button-primary ui-button-md" href="/users"><UsersGroupRoundedIcon size={16} />{t("manageAdministrators")}</Link>
            <Link className="ui-button ui-button-outline ui-button-md" href="/audit-logs">{t("viewAudit")}</Link>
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
      <PageSection title={locale === "id" ? "Ringkasan operasional" : "Operational snapshot"} description={locale === "id" ? "Statistik aktual dari modul yang terhubung di DATACENTER." : "Live counts from connected DATACENTER modules."}>
        <div className="overview-readiness-grid">
          {analytics.map((item) => <MetricCard key={item.label} label={item.label} value={item.value} note={item.note} icon={item.icon} />)}
        </div>
      </PageSection>
      <PageSection title={t("readiness")} description={t("readinessDescription")} action={<span className="overview-section-caption">{t("foundationAreas")}</span>}>
        <div className="overview-readiness-grid">
          {readiness.map((item) => {
            const content = <><span className={`overview-status-icon overview-status-${item.state} accent-${item.tone}`}>{item.icon}</span><span className="overview-status-copy"><span className="overview-status-label">{item.label}</span><strong className={`text-accent-${item.tone}`}>{item.value}</strong><span className="overview-status-note">{item.detail}</span></span>{item.href ? <span className="overview-status-arrow" aria-hidden="true">↗</span> : null}</>;
            return item.href ? <Link className="overview-status-card overview-status-card-link" href={item.href} key={item.label}>{content}</Link> : <div className="overview-status-card" key={item.label}>{content}</div>;
          })}
        </div>
      </PageSection>
      <div className="overview-lower-grid">
        <PageSection title={t("nextSteps")} description={t("nextStepsDescription")} action={<span className="overview-section-caption">{t("gettingStarted")}</span>}>
          <div className="overview-steps">
            <div className="overview-step"><span className="overview-step-number accent-blue">01</span><div><strong>{t("reviewAccess")}</strong><p>{t("reviewAccessDetail")}</p></div><Link href="/users" aria-label={t("manageAdministrators")}>{t("open")}</Link></div>
            <div className="overview-step"><span className="overview-step-number accent-green">02</span><div><strong>{t("inspectAudit")}</strong><p>{t("inspectAuditDetail")}</p></div><Link href="/audit-logs" aria-label={t("viewAudit")}>{t("open")}</Link></div>
            <div className="overview-step"><span className="overview-step-number accent-yellow">03</span><div><strong>{t("connectProject")}</strong><p>{t("connectProjectDetail")}</p></div><Link href="/projects" aria-label={t("projects")}>{t("open")}</Link></div>
          </div>
        </PageSection>
        <PageSection title={t("modules")} description={t("modulesDescription")} action={<span className="overview-section-caption">{t("roadmap")}</span>}>
          <div className="overview-module-list">{modules.map((module) => { const content = <><span className={`overview-module-icon accent-${module.tone}`}>{module.icon}</span><span className="overview-module-meta"><strong>{module.label}</strong><span>{module.detail}</span></span><span className="overview-module-state">{module.state}</span></>; return module.href ? <Link className="overview-module-row overview-module-row-link" href={module.href} key={module.label}>{content}</Link> : <div className="overview-module-row" key={module.label}>{content}</div>; })}</div>
          <div className="overview-module-footnote">{t("moduleFootnote")}</div>
        </PageSection>
      </div>
    </PageContainer>
  );
}
