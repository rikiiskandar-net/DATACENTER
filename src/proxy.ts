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

async function redirectLegacyBlogSlug(request: NextRequest) {
  const match = request.nextUrl.pathname.match(BLOG_ARTICLE_PATH);
  if (!match || RESERVED_BLOG_SLUGS.has(match[1])) return null;

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("blog_slug_redirects")
    .select("new_slug,status_code,website:managed_websites!inner(site_key)")
    .eq("old_slug", match[1])
    .eq("website.site_key", "personal-portfolio")
    .maybeSingle();

  if (error) throw new Error("Blog slug redirect information could not be loaded.");
  if (!data) return null;
  if (data.status_code !== 301 || typeof data.new_slug !== "string") {
    throw new Error("Blog slug redirect contains an unsupported status or destination.");
  }

  const destination = request.nextUrl.clone();
  destination.pathname = "/blog/" + data.new_slug;
  return NextResponse.redirect(destination, 301);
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
