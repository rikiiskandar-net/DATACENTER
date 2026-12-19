import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { GlobeIcon } from "@solar-icons/react/linear/globe";
import { PageContainer } from "@/components/content/page-container";
import { PageHeader } from "@/components/content/page-header";
import { requirePermission } from "@/lib/auth/authorization";
import { createAdminClient } from "@/lib/supabase/admin";
import { ContentManager } from "./content-manager";
import { listPortfolioContent } from "./actions";
import "./portfolio-admin.css";

export const metadata: Metadata = { title: "Portfolio CMS | DATACENTER", robots: { index: false, follow: false } };

export default async function PortfolioManagementPage() {
  await requirePermission("portfolio.read");
  const t = await getTranslations("WebManagement");
  const admin = createAdminClient();
  const [{ data: website, error: websiteError }, content] = await Promise.all([
    admin.from("managed_websites").select("id,name,primary_domain,status").eq("site_key", "personal-portfolio").single(),
    listPortfolioContent(),
  ]);
  if (websiteError || !website) throw new Error("Portfolio website registry could not be loaded.");
  const published = content.filter(x => x.status === "published").length;
  const drafts = content.filter(x => x.status === "draft").length;
  const scheduled = content.filter(x => x.status === "scheduled").length;\n  const moduleStats = [{ label: "Profil", type: "profile", tone: "blue" }, { label: "Projects", type: "project", tone: "green" }, { label: "Gallery", type: "gallery", tone: "purple" }, { label: "Journal", type: "journal", tone: "yellow" }, { label: "Development Log", type: "development_log", tone: "gray" }].map(module => ({ ...module, count: content.filter(item => item.content_type === module.type && item.status !== "trash").length, published: content.filter(item => item.content_type === module.type && item.status === "published").length }));
  return <PageContainer className="portfolio-admin-page">
    <PageHeader eyebrow={t("eyebrow")} title={t("title")} description={t("description")} actions={<div className="portfolio-header-actions"><a className="ui-button ui-button-outline ui-button-md" href="/web-management/portfolio/media">Media Library</a><a className="ui-button ui-button-outline ui-button-md" href="/web-management/portfolio/history">Riwayat</a><a className="ui-button ui-button-outline ui-button-md" href="/web-management/portfolio/settings">Pengaturan</a><a className="ui-button ui-button-outline ui-button-md" href="https://rikiiskandar.my.id" target="_blank" rel="noreferrer"><GlobeIcon size={16}/>{t("openSite")}</a></div>}/>
    <section className="portfolio-site-card"><div className="portfolio-site-mark"><GlobeIcon size={24}/></div><div className="portfolio-site-copy"><span className="portfolio-site-eyebrow">{t("site")}</span><h2>{website.name}</h2><a href="https://rikiiskandar.my.id" target="_blank" rel="noreferrer">{website.primary_domain} ↗</a></div><span className="portfolio-site-status"><i/>{t("active")}</span></section>
    <div className="portfolio-content-metrics"><article><span>{t("total")}</span><strong>{content.length}</strong><small>{t("content")}</small></article><article><span>{t("published")}</span><strong className="portfolio-metric-green">{published}</strong><small>Public</small></article><article><span>{t("drafts")}</span><strong className="portfolio-metric-blue">{drafts}</strong><small>Private</small></article><article><span>{t("scheduled")}</span><strong className="portfolio-metric-yellow">{scheduled}</strong><small>Publishing queue</small></article></div>
    <section className="portfolio-module-summary" aria-label="Ringkasan modul">{moduleStats.map(module => <article key={module.type} className={`portfolio-module-summary-card tone-${module.tone}`}><span>{module.label}</span><strong>{module.count}</strong><small>{module.published} dipublikasikan</small></article>)}</section>\n    <ContentManager initialItems={content}/>
  </PageContainer>;
}
