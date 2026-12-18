import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { GlobeIcon } from "@solar-icons/react/linear/globe";
import { FolderIcon } from "@solar-icons/react/linear/folder";
import { UsersGroupRoundedIcon } from "@solar-icons/react/linear/users-group-rounded";
import { WidgetIcon } from "@solar-icons/react/linear/widget";
import { DocumentTextIcon } from "@solar-icons/react/linear/document-text";
import { CodeIcon } from "@solar-icons/react/linear/code";
import { AltArrowRightIcon } from "@solar-icons/react/linear/alt-arrow-right";
import { PageContainer } from "@/components/content/page-container";
import { PageHeader } from "@/components/content/page-header";
import { PageSection } from "@/components/content/page-section";
import { requirePermission } from "@/lib/auth/authorization";
import { createAdminClient } from "@/lib/supabase/admin";
import "./portfolio-admin.css";

export const metadata: Metadata = {
  title: "Portfolio CMS | DATACENTER",
  robots: { index: false, follow: false },
};

const sections = [
  { key: "profile", icon: UsersGroupRoundedIcon, tone: "blue" },
  { key: "projects", icon: FolderIcon, tone: "green" },
  { key: "gallery", icon: WidgetIcon, tone: "purple" },
  { key: "journal", icon: DocumentTextIcon, tone: "yellow" },
  { key: "development", icon: CodeIcon, tone: "blue" },
  { key: "settings", icon: AltArrowRightIcon, tone: "gray" },
] as const;

export default async function PortfolioManagementPage() {
  await requirePermission("portfolio.read");
  const t = await getTranslations("WebManagement");
  const admin = createAdminClient();
  const { data: website, error: websiteError } = await admin
    .from("managed_websites")
    .select("id,name,primary_domain,status,updated_at")
    .eq("site_key", "personal-portfolio")
    .single();

  if (websiteError || !website) throw new Error("Portfolio website registry could not be loaded.");

  const { data: content, error: contentError } = await admin
    .from("website_content")
    .select("id,content_type,status")
    .eq("website_id", website.id)
    .limit(2000);

  if (contentError) throw new Error("Portfolio content summary could not be loaded.");

  const rows = content ?? [];
  const published = rows.filter((item) => item.status === "published").length;
  const drafts = rows.filter((item) => item.status === "draft").length;
  const scheduled = rows.filter((item) => item.status === "scheduled").length;

  return (
    <PageContainer className="portfolio-admin-page">
      <PageHeader
        eyebrow={t("eyebrow")}
        title={t("title")}
        description={t("description")}
        actions={<a className="ui-button ui-button-outline ui-button-md" href="https://rikiiskandar.my.id" target="_blank" rel="noreferrer"><GlobeIcon size={16} />{t("openSite")}</a>}
      />

      <section className="portfolio-site-card">
        <div className="portfolio-site-mark"><GlobeIcon size={24} /></div>
        <div className="portfolio-site-copy">
          <span className="portfolio-site-eyebrow">{t("site")}</span>
          <h2>{website.name}</h2>
          <a href="https://rikiiskandar.my.id" target="_blank" rel="noreferrer">{website.primary_domain} ↗</a>
        </div>
        <span className="portfolio-site-status"><i />{t("active")}</span>
      </section>

      <div className="portfolio-content-metrics">
        <article><span>{t("total")}</span><strong>{rows.length}</strong><small>{t("content")}</small></article>
        <article><span>{t("published")}</span><strong className="portfolio-metric-green">{published}</strong><small>Public</small></article>
        <article><span>{t("drafts")}</span><strong className="portfolio-metric-blue">{drafts}</strong><small>Private</small></article>
        <article><span>{t("scheduled")}</span><strong className="portfolio-metric-yellow">{scheduled}</strong><small>Publishing queue</small></article>
      </div>

      <PageSection title={t("sections")} description={t("sectionsDescription")}>
        <div className="portfolio-section-grid">
          {sections.map(({ key, icon: Icon, tone }) => (
            <article className="portfolio-section-card" key={key}>
              <span className={`portfolio-section-icon tone-${tone}`}><Icon size={20} /></span>
              <div><h3>{t(key)}</h3><p>{t(`${key}Description`)}</p></div>
              <span className="portfolio-section-next">{t("comingNext")}</span>
            </article>
          ))}
        </div>
      </PageSection>
      {rows.length === 0 ? <div className="portfolio-empty-note"><strong>{t("noContent")}</strong><span>{t("noContentDescription")}</span></div> : null}
      <p className="portfolio-connection-note">{t("connectionNote")}</p>
    </PageContainer>
  );
}
