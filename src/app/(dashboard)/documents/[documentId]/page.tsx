import type { Metadata } from "next";
import { getDocument } from "../actions";
import { DocumentEditor } from "../document-editor";

export const metadata: Metadata = { title: "Document | DATACENTER", robots: { index: false, follow: false } };

export default async function DocumentPage({ params }: { params: Promise<{ documentId: string }> }) {
  const { documentId } = await params;
  const document = await getDocument(documentId);
  return <DocumentEditor initialDocument={document} />;
}
