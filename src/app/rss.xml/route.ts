import { getPublishedArticles } from "@/lib/blog/public-data";

const escapeXml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

export async function GET() {
  try {
    const articles = await getPublishedArticles(50);
    const items = articles
      .map((article) => {
        const url = `https://rikiiskandar.my.id/blog/${article.slug}`;
        return [
          "<item>",
          `<title>${escapeXml(article.title)}</title>`,
          `<link>${url}</link>`,
          `<guid isPermaLink="true">${url}</guid>`,
          `<description>${escapeXml(article.excerpt)}</description>`,
          `<pubDate>${new Date(article.published_at ?? article.created_at).toUTCString()}</pubDate>`,
          `<dc:creator>${escapeXml(article.author_name)}</dc:creator>`,
          "</item>",
        ].join("");
      })
      .join("");

    const xml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/">',
      "<channel>",
      "<title>Blog Riki Iskandar</title>",
      "<link>https://rikiiskandar.my.id/blog</link>",
      "<description>Catatan tentang teknologi, AI, programming, dan produk digital.</description>",
      "<language>id-ID</language>",
      items,
      "</channel>",
      "</rss>",
    ].join("");

    return new Response(xml, {
      headers: {
        "Content-Type": "application/rss+xml; charset=utf-8",
        "Cache-Control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
      },
    });
  } catch {
    return new Response("RSS feed is temporarily unavailable.", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
}
