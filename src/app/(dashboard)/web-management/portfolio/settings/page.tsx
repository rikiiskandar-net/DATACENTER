import type {Metadata} from "next";
import {requirePermission} from "@/lib/auth/authorization";
import {createAdminClient} from "@/lib/supabase/admin";
import {PageContainer} from "@/components/content/page-container";
import {PageHeader} from "@/components/content/page-header";
import {PortfolioSettingsForm} from "../settings-form";
import "../portfolio-admin.css";
import "../content-manager.css";
import "../settings.css";
export const metadata:Metadata={title:"Portfolio Settings | DATACENTER",robots:{index:false,follow:false}};
export default async function PortfolioSettingsPage(){
 await requirePermission("portfolio.read");const admin=createAdminClient();
 const {data,error}=await admin.from("managed_websites").select("name,primary_domain,settings").eq("site_key","personal-portfolio").single();
 if(error||!data)throw new Error("Pengaturan website gagal dimuat.");
 const settings=data.settings&&typeof data.settings==="object"&&!Array.isArray(data.settings)?data.settings as Record<string,unknown>:{};
 const seo=settings.seo&&typeof settings.seo==="object"&&!Array.isArray(settings.seo)?settings.seo as Record<string,unknown>:{};
 const initial={name:data.name,domain:data.primary_domain,seoTitle:typeof seo.title==="string"?seo.title:"",seoDescription:typeof seo.description==="string"?seo.description:"",ogImageUrl:typeof seo.ogImageUrl==="string"?seo.ogImageUrl:""};
 return <PageContainer className="portfolio-admin-page"><PageHeader eyebrow="PORTFOLIO CMS" title="Pengaturan Website" description="Identitas, domain utama, dan SEO Personal Portfolio." actions={<a className="ui-button ui-button-outline ui-button-md" href="/web-management/portfolio">Kembali ke Portfolio</a>}/><PortfolioSettingsForm initial={initial}/></PageContainer>;
}