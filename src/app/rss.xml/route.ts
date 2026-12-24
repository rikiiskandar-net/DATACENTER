import { getPublishedArticles } from "@/lib/blog/public-data";

const escapeXml=(value:string)=>value.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;");
export async function GET(){
 const articles=await getPublishedArticles(50).catch(()=>[]);
 const items=articles.map(article=>`<item><title>${escapeXml(article.title)}</title><link>https://rikiiskandar.my.id/blog/${article.slug}</link><guid isPermaLink="true">https://rikiiskandar.my.id/blog/${article.slug}</guid><description>${escapeXml(article.excerpt)}</description><pubDate>${new Date(article.published_at??article.created_at).toUTCString()}</pubDate><dc:creator>${escapeXml(article.author_name)}</dc:creator></item>`).join("");
 const xml=`<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/"><channel><title>Blog Riki Iskandar</title><link>https://rikiiskandar.my.id/blog</link><description>Catatan tentang teknologi, AI, programming, dan produk digital.</description><language>id-ID</language>${items}</channel></rss>`;
 return new Response(xml,{headers:{"Content-Type":"application/rss+xml; charset=utf-8","Cache-Control":"public, max-age=300, s-maxage=3600, stale-while-revalidate=86400"}});
}
