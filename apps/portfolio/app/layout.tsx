import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Riki Iskandar — Personal Profile & Digital Portfolio",
  description: "Personal space of Riki Iskandar: projects, experiments, notes, and things being built.",
  metadataBase: new URL("https://rikiiskandar.my.id"),
  openGraph: {
    title: "Riki Iskandar — Digital Portfolio",
    description: "Projects, experiments, notes, and things being built.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#f6f8fc" }, { media: "(prefers-color-scheme: dark)", color: "#10141d" }],
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={plusJakarta.variable}>{children}</body>
    </html>
  );
}
