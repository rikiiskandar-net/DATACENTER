import type {Metadata} from "next";
import {requirePermission} from "@/lib/auth/authorization";
import {PageContainer} from "@/components/content/page-container";
import {PageHeader} from "@/components/content/page-header";
import {listPortfolioRevisions} from "../actions";
import {RevisionList} from "./revision-list";
import "../portfolio-admin.css";
import "../content-manager.css";
export const metadata:Metadata={title:"Riwayat Konten | Portfolio CMS",robots:{index:false,follow:false}};
export default async function PortfolioHistoryPage(){await requirePermission("portfolio.read");const items=await listPortfolioRevisions();return <PageContainer className="portfolio-admin-page"><PageHeader eyebrow="PORTFOLIO CMS" title="Riwayat Konten" description="Snapshot otomatis dari perubahan konten. Pemulihan versi akan membuat Draft baru." actions={<a className="ui-button ui-button-outline ui-button-md" href="/web-management/portfolio">Kembali ke Portfolio</a>}/><RevisionList items={items}/></PageContainer>;}