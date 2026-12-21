import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

/**
 * Portfolio images are uploaded to the public `portfolio-media` Supabase Storage bucket.
 * Only that host/path is allowed through the Next.js image optimizer; any other HTTPS
 * image URL entered in the CMS is still rendered, just without optimization
 * (see `src/app/portfolio/portfolio-image.tsx`).
 */
function supabaseStorageHost() {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").hostname;
  } catch {
    return null;
  }
}

const storageHost = supabaseStorageHost();

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: storageHost
      ? [{ protocol: "https", hostname: storageHost, pathname: "/storage/v1/object/public/**" }]
      : [],
  },
};

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

export default withNextIntl(nextConfig);
