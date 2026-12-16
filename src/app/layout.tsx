import type { Metadata, Viewport } from "next";
import { ThemeProvider } from "@/components/theme-provider";
import { AppTooltipProvider } from "@/components/ui/tooltip-provider";
import { Toaster } from "@/components/ui/toaster";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "DATACENTER — Operations Platform",
    template: "%s | DATACENTER",
  },
  description: "Personal Digital Operations Platform.",
  applicationName: "DATACENTER",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f8f9fa" },
    { media: "(prefers-color-scheme: dark)", color: "#111318" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" suppressHydrationWarning>
      <body>
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          <AppTooltipProvider>
            {children}
            <Toaster />
          </AppTooltipProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
