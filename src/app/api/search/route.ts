import { NextResponse } from "next/server";
import { hasPermission } from "@/lib/auth/authorization";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type SearchResult = {
  id: string;
  title: string;
  subtitle: string;
  kind: "project" | "document" | "website" | "portfolio" | "admin" | "audit";
  href: string;
};

function normalizeTerm(value: string) {
  return value.replace(/[,%()\\]/g, " ").replace(/[%_]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
}

export async function GET(request: Request) {
  const term = normalizeTerm(new URL(request.url).searchParams.get("q") ?? "");
  if (term.length < 2) return NextResponse.json({ results: [] });

  const [canReadProjects, canReadDocuments, canReadPortfolio, canReadUsers, canReadAudit] = await Promise.all([
    hasPermission("projects.read"), hasPermission("documents.read"), hasPermission("portfolio.read"),
    hasPermission("users.read"), hasPermission("audit.read"),
  ]);
  if (![canReadProjects, canReadDocuments, canReadPortfolio, canReadUsers, canReadAudit].some(Boolean)) {
    return NextResponse.json({ results: [] });
  }

  const admin = createAdminClient();
  const pattern = `%${term}%`;
  const searches: Promise<SearchResult[]>[] = [];

  if (canReadProjects) searches.push((async () => {
    const { data } = await admin.from("projects").select("id,name,description,status")
      .or(`name.ilike.${pattern},description.ilike.${pattern}`).is("archived_at", null)
      .order("updated_at", { ascending: false }).limit(5);
    return (data ?? []).map((row) => ({
      id: row.id, title: row.name, subtitle: [row.status, row.description].filter(Boolean).join(" · "),
      kind: "project" as const, href: `/projects/${row.id}`,
    }));
  })());

  if (canReadDocuments) searches.push((async () => {
    const { data } = await admin.from("documents").select("id,title,plain_text,updated_at")
      .or(`title.ilike.${pattern},plain_text.ilike.${pattern}`).is("deleted_at", null)
      .order("updated_at", { ascending: false }).limit(5);
    return (data ?? []).map((row) => ({
      id: row.id, title: row.title, subtitle: (row.plain_text ?? "").replace(/\s+/g, " ").slice(0, 100),
      kind: "document" as const, href: `/documents/${row.id}`,
    }));
  })());

  if (canReadPortfolio) {
    searches.push((async () => {
      const { data } = await admin.from("managed_websites").select("id,name,primary_domain,status")
        .or(`name.ilike.${pattern},primary_domain.ilike.${pattern}`).limit(4);
      return (data ?? []).map((row) => ({
        id: row.id, title: row.name, subtitle: [row.primary_domain, row.status].filter(Boolean).join(" · "),
        kind: "website" as const, href: "/web-management/portfolio",
      }));
    })());
    searches.push((async () => {
      const { data } = await admin.from("website_content").select("id,title,excerpt,content_type,status")
        .or(`title.ilike.${pattern},excerpt.ilike.${pattern}`).neq("status", "trash")
        .order("updated_at", { ascending: false }).limit(5);
      return (data ?? []).map((row) => ({
        id: row.id, title: row.title, subtitle: [row.content_type, row.status, row.excerpt].filter(Boolean).join(" · ").slice(0, 120),
        kind: "portfolio" as const, href: "/web-management/portfolio",
      }));
    })());
  }

  if (canReadUsers) searches.push((async () => {
    const { data } = await admin.from("user_profiles").select("id,display_name,email,account_status")
      .or(`display_name.ilike.${pattern},email.ilike.${pattern}`).limit(5);
    return (data ?? []).map((row) => ({
      id: row.id, title: row.display_name || row.email, subtitle: [row.email, row.account_status].filter(Boolean).join(" · "),
      kind: "admin" as const, href: "/users",
    }));
  })());

  if (canReadAudit) searches.push((async () => {
    const { data } = await admin.from("audit_logs").select("id,action,resource_type,outcome")
      .ilike("action", pattern).order("created_at", { ascending: false }).limit(4);
    return (data ?? []).map((row) => ({
      id: String(row.id), title: row.action.replaceAll(".", " · "), subtitle: [row.resource_type, row.outcome].filter(Boolean).join(" · "),
      kind: "audit" as const, href: "/audit-logs",
    }));
  })());

  const results = (await Promise.all(searches)).flat().slice(0, 24);
  return NextResponse.json({ results }, { headers: { "Cache-Control": "private, no-store" } });
}
