import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { requirePermission } from "@/lib/auth/authorization";
import { PageContainer } from "@/components/content/page-container";
import { PageHeader } from "@/components/content/page-header";
import { listPortfolioMedia } from "../media-actions";
import { MediaLibrary } from "../media-library";

export const metadata: Metadata = { title: "Media Library | Portfolio CMS", robots: { index: false, follow: false } };
export default async function PortfolioMediaPage(){
 await requirePermission("portfolio.read");
 const t=await getTranslations("WebManagement");
 const media=await listPortfolioMedia();
 return <PageContainer className="portfolio-admin-page"><PageHeader eyebrow="PORTFOLIO CMS" title="Media Library" description="Kelola gambar dan aset visual untuk Personal Portfolio." actions={<a className="ui-button ui-button-outline ui-button-md" href="/web-management/portfolio">{t("backToPortfolio")}</a>}/><MediaLibrary initialMedia={media}/></PageContainer>;
}