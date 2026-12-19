import { type NextRequest, NextResponse } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

const PORTFOLIO_HOSTS = new Set(["rikiiskandar.my.id", "www.rikiiskandar.my.id"]);

export async function proxy(request: NextRequest) {
  const hostname = request.headers.get("host")?.split(":")[0]?.toLowerCase();

  // Keep the public root domain isolated from the authenticated DATACENTER app.
  if (hostname && PORTFOLIO_HOSTS.has(hostname) && !request.nextUrl.pathname.startsWith("/api")) {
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
