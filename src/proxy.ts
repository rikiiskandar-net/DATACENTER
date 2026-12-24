import { type NextRequest, NextResponse } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

const PORTFOLIO_HOSTS = new Set(["rikiiskandar.my.id", "www.rikiiskandar.my.id"]);
const PUBLIC_BLOG_PATHS = [
  /^\/blog(?:\/|$)/,
  /^\/(?:sitemap\.xml|robots\.txt|rss\.xml|feed\.xml)$/,
];

export async function proxy(request: NextRequest) {
  const hostname = request.headers.get("host")?.split(":")[0]?.toLowerCase();
  const pathname = request.nextUrl.pathname;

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
