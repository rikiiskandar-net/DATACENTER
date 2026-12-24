import type { Metadata } from "next";
import Link from "next/link";
import { PageContainer } from "@/components/content/page-container";
import { PageHeader } from "@/components/content/page-header";
import { requirePermission } from "@/lib/auth/authorization";
import { BlogArticleEditor } from "../blog-article-editor";
import "../blog-admin.css";

export const metadata:Metadata={title:"New Blog Article | DATACENTER",robots:{index:false,follow:false}};
export default async function NewBlogArticlePage(){
 await requirePermission("blog.manage");
 return <PageContainer className="blog-admin-page"><PageHeader eyebrow="BLOG EDITOR" title="Artikel baru" description="Tulis artikel dengan struktur konten dan metadata SEO yang rapi." actions={<Link className="ui-button ui-button-outline ui-button-md" href="/web-management/blog">← Kembali ke Blog</Link>}/><BlogArticleEditor/></PageContainer>;
}
