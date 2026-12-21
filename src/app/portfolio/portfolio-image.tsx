import Image, { type ImageProps } from "next/image";

const STORAGE_PATH_PREFIX = "/storage/v1/object/public/";

function getStorageHost() {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").hostname;
  } catch {
    return "";
  }
}

const STORAGE_HOST = getStorageHost();

/** True only for public Supabase Storage objects, the one remote source allowed in next.config.ts. */
function isOptimizable(src: string) {
  if (!STORAGE_HOST) return false;
  try {
    const url = new URL(src);
    return url.protocol === "https:" && url.hostname === STORAGE_HOST && url.pathname.startsWith(STORAGE_PATH_PREFIX);
  } catch {
    return false;
  }
}

type PortfolioImageProps = Omit<ImageProps, "src" | "unoptimized"> & { src: string };

/**
 * next/image wrapper for CMS-provided URLs.
 * Supabase Storage images are optimized (AVIF/WebP, responsive sizes); other HTTPS URLs fall back to
 * the original file so an unlisted host can never break the page.
 */
export function PortfolioImage({ src, alt, ...props }: PortfolioImageProps) {
  return <Image src={src} alt={alt} unoptimized={!isOptimizable(src)} {...props} />;
}
