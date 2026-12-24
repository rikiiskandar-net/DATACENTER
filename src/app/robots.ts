import type { MetadataRoute } from "next";
export default function robots():MetadataRoute.Robots{
 return {rules:[{userAgent:"*",allow:["/","/blog","/blog/"],disallow:["/web-management/","/api/","/login","/overview","/profile","/ai","/devices"]}],sitemap:"https://rikiiskandar.my.id/sitemap.xml",host:"https://rikiiskandar.my.id"};
}
