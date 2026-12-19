import { createAdminClient } from "@/lib/supabase/admin";
import { cache } from "react";
import type { Metadata } from "next";
import PortfolioView from "./portfolio-view";

export const revalidate = 60;
export async function generateMetadata(): Promise<Metadata> {
 const { settings } = await getPortfolioData();
 const seo = settings.seo && typeof settings.seo === "object" && !Array.isArray(settings.seo)
  ? settings.seo as Record<string, unknown>
  : {};
 const title = typeof seo.title === "string" && seo.title.trim() ? seo.title : "Riki Iskandar — Personal Portfolio";
 const description = typeof seo.description === "string" && seo.description.trim()
  ? seo.description
  : "Personal portfolio Riki Iskandar — proyek digital, web development, dan eksperimen teknologi.";
 const image = typeof seo.ogImageUrl === "string" && seo.ogImageUrl.startsWith("https://") ? seo.ogImageUrl : undefined;
 return {
  title,
  description,
  openGraph: { title, description, type: "website", url: "https://rikiiskandar.my.id", images: image ? [image] : [] },
  twitter: { card: image ? "summary_large_image" : "summary", title, description, images: image ? [image] : [] },
 };
}

type Row = { content_type:string; title:string; slug:string; excerpt:string; body:Record<string,unknown>; metadata:Record<string,unknown>; published_at:string|null; sort_order:number };
type PortfolioData = { settings: Record<string, unknown>; rows: Row[] };

// Shared per-render read: metadata and page use the same website/content snapshot.
const getPortfolioData = cache(async (): Promise<PortfolioData> => {
 try {
  const admin = createAdminClient();
  const { data: site, error: siteError } = await admin
   .from("managed_websites")
   .select("id,settings")
   .eq("site_key", "personal-portfolio")
   .maybeSingle();

  if (siteError) {
   console.error("[portfolio] Failed to load website settings:", siteError.message);
   return { settings: {}, rows: [] };
  }
  if (!site) return { settings: {}, rows: [] };

  const settings = site.settings && typeof site.settings === "object" && !Array.isArray(site.settings)
   ? site.settings as Record<string, unknown>
   : {};
  const { data, error } = await admin
   .from("website_content")
   .select("content_type,title,slug,excerpt,body,metadata,published_at,sort_order")
   .eq("website_id", site.id)
   .eq("status", "published")
   .order("sort_order")
   .order("published_at", { ascending: false })
   .limit(100);

  if (error) {
   console.error("[portfolio] Failed to load published content:", error.message);
   return { settings, rows: [] };
  }
  return { settings, rows: (data ?? []) as Row[] };
 } catch (error) {
  console.error("[portfolio] Supabase is temporarily unavailable; rendering editorial fallbacks.", error);
  return { settings: {}, rows: [] };
 }
});
const fallbackProjects = [
 {number:"01",name:"DATACENTER",type:"Platform ruang kerja digital",status:"Dalam pengembangan",description:"Membangun ruang kerja digital yang menyatukan berbagai tools, dokumen, dan aktivitas sehari-hari dalam satu tempat.",stack:["Next.js","TypeScript","Supabase"],className:"project-featured",mark:"DC",href:"https://datacenter.rikiiskandar.my.id"},
 {number:"02",name:"Dapur Arabella",type:"Platform bisnis digital",status:"Proyek aktif",description:"Mengembangkan etalase digital dan kehadiran online untuk usaha makanan rumahan.",stack:["E-commerce","Web","Business"],className:"",mark:"DA"},
 {number:"03",name:"AI Experiments",type:"Riset & prototipe",status:"Eksplorasi berkelanjutan",description:"Eksperimen kecil seputar pengembangan berbantuan AI, otomasi, dan tools untuk menyelesaikan masalah nyata.",stack:["AI","Automation","Prototyping"],className:"",mark:"AI"}
];
const fallbackJourney = [
 {date:"NOW",title:"Mengembangkan DATACENTER",description:"Membangun ruang kerja digital dengan fokus pada tools yang bermanfaat, fondasi yang andal, dan desain antarmuka yang matang.",type:"Building"},
 {date:"ONGOING",title:"Mengembangkan bisnis digital",description:"Mengeksplorasi cara usaha makanan rumahan memanfaatkan kehadiran digital, informasi yang jelas, dan alur kerja online yang sederhana.",type:"Business"},
 {date:"ALWAYS",title:"Belajar lewat berkarya",description:"Mengubah rasa ingin tahu menjadi eksperimen, menguji ide, dan belajar melalui proyek nyata.",type:"Learning"}
];
const fallbackGallery = [
 {number:"01",title:"Eksplorasi antarmuka",caption:"Mengeksplorasi tampilan yang rapi dan fungsional.",style:"gallery-blue",symbol:"⌘"},
 {number:"02",title:"Berpikir sistematis",caption:"Menyederhanakan alur kerja yang kompleks.",style:"gallery-green",symbol:"◫"},
 {number:"03",title:"Eksperimen kecil",caption:"Mengubah ide menjadi prototipe.",style:"gallery-yellow",symbol:"✳"},
 {number:"04",title:"Detail produk",caption:"Hal kecil juga berarti.",style:"gallery-lilac",symbol:"＋"}
];
function text(value:unknown,fallback=""){return typeof value==="string"?value:fallback;}
function list(value:unknown){return Array.isArray(value)?value.filter((x):x is string=>typeof x==="string").slice(0,12):[];}
function safeUrl(value:unknown){if(typeof value!=="string")return "";try{const url=new URL(value);return url.protocol==="https:"||url.protocol==="http:"?url.toString():"";}catch{return "";}}
function safeImageUrl(value:unknown){const url=safeUrl(value);return url.startsWith("https://")?url:"";}
export default async function PublicPortfolioPage(){
 const { rows } = await getPortfolioData();
 const profileRow=rows.find(x=>x.content_type==="profile");
 const profileMeta=profileRow?.metadata??{};
 const profile={name:text(profileMeta.name,profileRow?.title||"Riki Iskandar"),headline:text(profileMeta.headline,profileRow?.excerpt||"Penggemar produk digital"),bio:text(profileRow?.body?.text,"Saya Riki — senang mengeksplorasi web development, produk digital, dan pemanfaatan teknologi untuk hal-hal praktis. Di sini saya berbagi proyek yang sedang dibangun, hal yang dipelajari, dan proses di baliknya."),email:typeof profileMeta.email==="string"&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profileMeta.email)?profileMeta.email:"hello@rikiiskandar.my.id",github:safeUrl(profileMeta.github)||"https://github.com/rikiiskandar-net",location:text(profileMeta.location,"IDN"),avatarUrl:safeImageUrl(profileMeta.avatarUrl)||undefined,coverUrl:safeImageUrl(profileMeta.coverUrl)||undefined,socials:Array.isArray(profileMeta.socialLinks)?profileMeta.socialLinks.filter((item):item is Record<string,unknown>=>Boolean(item)&&typeof item==="object"&&!Array.isArray(item)).map(item=>({label:text(item.label,"Social"),url:safeUrl(item.url)})).filter(item=>item.url).slice(0,8):[{label:"GitHub",url:"https://github.com/rikiiskandar-net"}]};
 const projectRows=rows.filter(x=>x.content_type==="project");
 const projects=projectRows.length?projectRows.map((x,i)=>({number:String(i+1).padStart(2,"0"),name:x.title,type:text(x.metadata.type,"Proyek digital"),status:text(x.metadata.status,"Dalam pengembangan"),description:text(x.body.text,x.excerpt),stack:list(x.metadata.stack),className:text(x.metadata.className,i===0?"project-featured":""),mark:text(x.metadata.mark,x.title.slice(0,2).toUpperCase()),href:safeUrl(x.metadata.href)||undefined,imageUrl:safeImageUrl(x.metadata.imageUrl)||undefined})):fallbackProjects;
 const logRows=rows.filter(x=>x.content_type==="development_log");
 const journey=logRows.length?logRows.map(x=>({date:text(x.metadata.date,x.published_at?new Date(x.published_at).toLocaleDateString("id-ID"):"UPDATE"),title:x.title,description:text(x.body.text,x.excerpt),type:text(x.metadata.category,"Development"),imageUrl:safeImageUrl(x.metadata.imageUrl)||undefined})):fallbackJourney;
 const galleryRows=rows.filter(x=>x.content_type==="gallery");
 const styles=["gallery-blue","gallery-green","gallery-yellow","gallery-lilac"];
 const gallery=galleryRows.length?galleryRows.map((x,i)=>({number:String(i+1).padStart(2,"0"),title:x.title,caption:x.excerpt,style:text(x.metadata.style,styles[i%styles.length]),symbol:text(x.metadata.symbol,"✳"),imageUrl:safeImageUrl(x.metadata.imageUrl)||undefined})):fallbackGallery;
 const journal=rows.filter(x=>x.content_type==="journal").map(x=>({title:x.title,excerpt:text(x.body.text,x.excerpt),slug:x.slug,imageUrl:safeImageUrl(x.metadata.imageUrl)||undefined}));
 return <PortfolioView projects={projects} journey={journey} gallery={gallery} journal={journal} profile={profile}/>;
}