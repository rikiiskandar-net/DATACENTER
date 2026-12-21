import type { Metadata } from "next";
import PortfolioView from "./portfolio-view";
import { buildPortfolioViewModel, getPortfolioData, readSeo } from "./portfolio-data";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const { settings } = await getPortfolioData();
  const { title, description, image } = readSeo(settings);

  return {
    title,
    description,
    openGraph: { title, description, type: "website", url: "https://rikiiskandar.my.id", images: image ? [image] : [] },
    twitter: { card: image ? "summary_large_image" : "summary", title, description, images: image ? [image] : [] },
  };
}

export default async function PublicPortfolioPage() {
  const { rows } = await getPortfolioData();
  return <PortfolioView {...buildPortfolioViewModel(rows)} />;
}
