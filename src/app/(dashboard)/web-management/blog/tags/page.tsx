import type { Metadata } from "next";
import Link from "next/link";
import { PageContainer } from "@/components/content/page-container";
import { PageHeader } from "@/components/content/page-header";
import { requirePermission } from "@/lib/auth/authorization";
import { createAdminClient } from "@/lib/supabase/admin";
import { BlogTaxonomyManager, type BlogTaxonomyItem } from "../blog-taxonomy-manager";
import "../blog-admin.css";

export const metadata: Metadata = {
  title: "Blog Tags | DATACENTER",
  robots: { index: false, follow: false },
};

export default async function BlogTagsPage() {
  await requirePermission("blog.manage");
  const admin = createAdminClient();
  const { data: site, error: siteError } = await admin.from("managed_websites")
    .select("id").eq("site_key", "personal-portfolio").single();
  if (siteError || !site) throw new Error("Website portfolio tidak ditemukan.");

  const [{ data: tags, error: tagError }, { data: links, error: linkError }] =
    await Promise.all([
      admin.from("blog_tags").select("id,name,slug")
        .eq("website_id", site.id).order("name"),
      admin.from("blog_article_tags").select("tag_id")
        .eq("website_id", site.id),
    ]);
  if (tagError || linkError) throw new Error("Data tag Blog tidak dapat dimuat.");

  const counts = new Map<string, number>();
  for (const link of links ?? []) counts.set(link.tag_id, (counts.get(link.tag_id) ?? 0) + 1);
  const items: BlogTaxonomyItem[] = (tags ?? []).map((item) => ({
    ...item,
    articleCount: counts.get(item.id) ?? 0,
  }));

  return (
    <PageContainer className="blog-admin-page">
      <PageHeader
        eyebrow="BLOG MANAGEMENT"
        title="Tag"
        description="Kelola label topik, teknologi, dan konsep untuk membantu penemuan artikel."
        actions={
          <div className="blog-admin-header-actions">
            <Link className="ui-button ui-button-outline ui-button-md" href="/web-management/blog/categories">Kelola kategori</Link>
            <Link className="ui-button ui-button-primary ui-button-md" href="/web-management/blog">Kembali ke Blog</Link>
          </div>
        }
      />
      <BlogTaxonomyManager kind="tags" initialItems={items}/>
    </PageContainer>
  );
}
