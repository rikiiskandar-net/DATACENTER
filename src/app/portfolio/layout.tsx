import type { Metadata } from "next";
import "./portfolio.css";

export const metadata: Metadata = {
  title: "Riki Iskandar — Personal Profile & Digital Portfolio",
  description: "Personal space of Riki Iskandar: projects, experiments, notes, and things being built.",
  openGraph: {
    title: "Riki Iskandar — Digital Portfolio",
    description: "Projects, experiments, notes, and things being built.",
    type: "website",
  },
};

export default function PortfolioLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
