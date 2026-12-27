import { type NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { updateSession } from "@/lib/supabase/proxy";

const PORTFOLIO_HOSTS = new Set(["rikiiskandar.my.id", "www.rikiiskandar.my.id"]);
const PUBLIC_BLOG_PATHS = [
  /^\/blog(?:\/|$)/,
  /^\/(?:sitemap\.xml|robots\.txt|rss\.xml|feed\.xml)$/,
];
const RESERVED_BLOG_SLUGS = new Set(["category", "tag", "search", "archive", "preview"]);
const BLOG_ARTICLE_PATH = /^\/blog\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/;
const REDIRECT_CACHE_TTL_MS = 30_000;
const REDIRECT_CACHE_MAX_ENTRIES = 256;

type LegacyRedirect = { newSlug: string; statusCode: 301 } | null;
const redirectCache = new Map<string, { value: LegacyRedirect; expiresAt: number }>();
const pendingRedirectLookups = new Map<string, Promise<LegacyRedirect>>();

async function lookupLegacyBlogSlug(slug: string): Promise<LegacyRedirect> {
  const cached = redirectCache.get(slug);
  if (cached && cached.expiresAt > Date.now()) return cached.value;
  if (cached) redirectCache.delete(slug);

  const pending = pendingRedirectLookups.get(slug);
  if (pending) return pending;

  const lookup = (async (): Promise<LegacyRedirect> => {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("blog_slug_redirects")
      .select("new_slug,status_code,website:managed_websites!inner(site_key)")
      .eq("old_slug", slug)
      .eq("website.site_key", "personal-portfolio")
      .maybeSingle();

    if (error) throw new Error("Blog slug redirect information could not be loaded.");
    if (!data) return null;
    if (
      data.status_code !== 301 ||
      typeof data.new_slug !== "string" ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(data.new_slug)
    ) {
      throw new Error("Blog slug redirect contains an unsupported status or destination.");
    }
    return { newSlug: data.new_slug, statusCode: 301 };
  })();

  pendingRedirectLookups.set(slug, lookup);
  try {
    const value = await lookup;
    if (redirectCache.size >= REDIRECT_CACHE_MAX_ENTRIES) {
      const oldestKey = redirectCache.keys().next().value;
      if (oldestKey) redirectCache.delete(oldestKey);
    }
    redirectCache.set(slug, {
      value,
      expiresAt: Date.now() + REDIRECT_CACHE_TTL_MS,
    });
    return value;
  } finally {
    pendingRedirectLookups.delete(slug);
  }
}

async function redirectLegacyBlogSlug(request: NextRequest) {
  const match = request.nextUrl.pathname.match(BLOG_ARTICLE_PATH);
  if (!match || RESERVED_BLOG_SLUGS.has(match[1])) return null;

  const redirect = await lookupLegacyBlogSlug(match[1]);
  if (!redirect) return null;

  const destination = request.nextUrl.clone();
  destination.pathname = "/blog/" + redirect.newSlug;
  return NextResponse.redirect(destination, redirect.statusCode);
}

export async function proxy(request: NextRequest) {
  const hostname = request.headers.get("host")?.split(":")[0]?.toLowerCase();
  const pathname = request.nextUrl.pathname;

  const legacyRedirect = await redirectLegacyBlogSlug(request);
  if (legacyRedirect) return legacyRedirect;

  // The root domain serves the public portfolio and editorial blog.
  // Keep blog and crawler endpoints on their real App Router routes.
  if (hostname && PORTFOLIO_HOSTS.has(hostname) && !pathname.startsWith("/api")) {
    if (PUBLIC_BLOG_PATHS.some((pattern) => pattern.test(pathname))) {
      return updateSession(request);
    }

    const destination = request.nextUrl.clone();
    destination.pathname = "/portfolio";
    return NextResponse.rewrite(destination);
  }

  return updateSession(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
