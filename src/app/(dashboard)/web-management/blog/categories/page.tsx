import type { Metadata } from "next";
import Link from "next/link";
import { PageContainer } from "@/components/content/page-container";
import { PageHeader } from "@/components/content/page-header";
import { requirePermission } from "@/lib/auth/authorization";
import { createAdminClient } from "@/lib/supabase/admin";
import { BlogTaxonomyManager, type BlogTaxonomyItem } from "../blog-taxonomy-manager";
import "../blog-admin.css";

export const metadata: Metadata = {
  title: "Blog Categories | DATACENTER",
  robots: { index: false, follow: false },
};

export default async function BlogCategoriesPage() {
  await requirePermission("blog.manage");
  const admin = createAdminClient();
  const { data: site, error: siteError } = await admin.from("managed_websites")
    .select("id").eq("site_key", "personal-portfolio").single();
  if (siteError || !site) throw new Error("Website portfolio tidak ditemukan.");

  const [{ data: categories, error: categoryError }, { data: links, error: linkError }] =
    await Promise.all([
      admin.from("blog_categories")
        .select("id,name,slug,description,seo_title,seo_description")
        .eq("website_id", site.id).order("name"),
      admin.from("blog_article_categories").select("category_id")
        .eq("website_id", site.id),
    ]);
  if (categoryError || linkError) throw new Error("Data kategori Blog tidak dapat dimuat.");

  const counts = new Map<string, number>();
  for (const link of links ?? []) counts.set(link.category_id, (counts.get(link.category_id) ?? 0) + 1);
  const items: BlogTaxonomyItem[] = (categories ?? []).map((item) => ({
    ...item,
    articleCount: counts.get(item.id) ?? 0,
  }));

  return (
    <PageContainer className="blog-admin-page">
      <PageHeader
        eyebrow="BLOG MANAGEMENT"
        title="Kategori"
        description="Kelola kelompok topik dan metadata SEO untuk halaman kategori Blog."
        actions={
          <div className="blog-admin-header-actions">
            <Link className="ui-button ui-button-outline ui-button-md" href="/web-management/blog/tags">Kelola tag</Link>
            <Link className="ui-button ui-button-primary ui-button-md" href="/web-management/blog">Kembali ke Blog</Link>
          </div>
        }
      />
      <BlogTaxonomyManager kind="categories" initialItems={items}/>
    </PageContainer>
  );
}
