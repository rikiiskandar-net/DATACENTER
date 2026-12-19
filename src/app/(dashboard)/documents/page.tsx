import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { requirePermission } from "@/lib/auth/authorization";
import { listDocuments } from "./actions";
import { DocumentsWorkspace } from "./documents-workspace";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Documents");
  return { title: `${t("title")} | DATACENTER`, robots: { index: false, follow: false } };
}

export default async function DocumentsPage() {
  await requirePermission("documents.read");
  const documents = await listDocuments("all");
  return <DocumentsWorkspace initialDocuments={documents} />;
}
