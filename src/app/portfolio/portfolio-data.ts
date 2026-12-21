import "server-only";

import { cache } from "react";
import { createAdminClient } from "@/lib/supabase/admin";
import type {
  Gallery,
  Journal,
  Journey,
  PortfolioViewModel,
  Profile,
  Project,
  SocialLink,
} from "./portfolio-types";

type JsonRecord = Record<string, unknown>;

export type PortfolioRow = {
  content_type: string;
  title: string;
  slug: string;
  excerpt: string;
  body: JsonRecord;
  metadata: JsonRecord;
  published_at: string | null;
  sort_order: number;
};

export type PortfolioData = { settings: JsonRecord; rows: PortfolioRow[] };

const EMPTY_DATA: PortfolioData = { settings: {}, rows: [] };

/* -------------------------------------------------------------------------- */
/* Defensive readers for untrusted JSON coming from the CMS                    */
/* -------------------------------------------------------------------------- */

const isRecord = (value: unknown): value is JsonRecord =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const text = (value: unknown, fallback = "") => (typeof value === "string" ? value : fallback);

const stringList = (value: unknown, max = 12) =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === "string").slice(0, max) : [];

function safeUrl(value: unknown) {
  if (typeof value !== "string") return "";
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : "";
  } catch {
    return "";
  }
}

/** Public images must be served over HTTPS. */
function safeImageUrl(value: unknown) {
  const url = safeUrl(value);
  return url.startsWith("https://") ? url : "";
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const pad = (index: number) => String(index + 1).padStart(2, "0");

/* -------------------------------------------------------------------------- */
/* Data loading                                                                */
/* -------------------------------------------------------------------------- */

/**
 * One request-scoped read shared by `generateMetadata()` and the page.
 * Any failure is logged server-side and the page renders its editorial fallback.
 */
export const getPortfolioData = cache(async (): Promise<PortfolioData> => {
  try {
    const admin = createAdminClient();
    const { data: site, error: siteError } = await admin
      .from("managed_websites")
      .select("id,settings")
      .eq("site_key", "personal-portfolio")
      .maybeSingle();

    if (siteError) {
      console.error("[portfolio] Failed to load website settings:", siteError.message);
      return EMPTY_DATA;
    }
    if (!site) return EMPTY_DATA;

    const settings = isRecord(site.settings) ? site.settings : {};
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
    return { settings, rows: (data ?? []) as PortfolioRow[] };
  } catch (error) {
    console.error("[portfolio] Supabase is temporarily unavailable; rendering editorial fallbacks.", error);
    return EMPTY_DATA;
  }
});

/** SEO fields from `managed_websites.settings.seo`, with safe defaults. */
export function readSeo(settings: JsonRecord) {
  const seo = isRecord(settings.seo) ? settings.seo : {};
  const title = typeof seo.title === "string" && seo.title.trim() ? seo.title : "Riki Iskandar — Personal Portfolio";
  const description =
    typeof seo.description === "string" && seo.description.trim()
      ? seo.description
      : "Personal portfolio Riki Iskandar — proyek digital, web development, dan eksperimen teknologi.";
  const image = typeof seo.ogImageUrl === "string" && seo.ogImageUrl.startsWith("https://") ? seo.ogImageUrl : undefined;
  return { title, description, image };
}

/* -------------------------------------------------------------------------- */
/* Editorial fallbacks (kept until the owner publishes replacement content)    */
/* -------------------------------------------------------------------------- */

const FALLBACK_BIO =
  "Saya Riki — senang mengeksplorasi web development, produk digital, dan pemanfaatan teknologi untuk hal-hal praktis. Di sini saya berbagi proyek yang sedang dibangun, hal yang dipelajari, dan proses di baliknya.";

const DEFAULT_SKILLS = ["Web Development", "Produk Digital", "AI Workflow", "Eksperimen"];

const FALLBACK_PROJECTS: Project[] = [
  {
    number: "01",
    name: "DATACENTER",
    type: "Platform ruang kerja digital",
    status: "Dalam pengembangan",
    description:
      "Membangun ruang kerja digital yang menyatukan berbagai tools, dokumen, dan aktivitas sehari-hari dalam satu tempat.",
    stack: ["Next.js", "TypeScript", "Supabase"],
    className: "project-featured",
    mark: "DC",
    href: "https://datacenter.rikiiskandar.my.id",
  },
  {
    number: "02",
    name: "Dapur Arabella",
    type: "Platform bisnis digital",
    status: "Proyek aktif",
    description: "Mengembangkan etalase digital dan kehadiran online untuk usaha makanan rumahan.",
    stack: ["E-commerce", "Web", "Business"],
    className: "",
    mark: "DA",
  },
  {
    number: "03",
    name: "AI Experiments",
    type: "Riset & prototipe",
    status: "Eksplorasi berkelanjutan",
    description:
      "Eksperimen kecil seputar pengembangan berbantuan AI, otomasi, dan tools untuk menyelesaikan masalah nyata.",
    stack: ["AI", "Automation", "Prototyping"],
    className: "",
    mark: "AI",
  },
];

const FALLBACK_JOURNEY: Journey[] = [
  {
    date: "NOW",
    title: "Mengembangkan DATACENTER",
    description:
      "Membangun ruang kerja digital dengan fokus pada tools yang bermanfaat, fondasi yang andal, dan desain antarmuka yang matang.",
    type: "Building",
  },
  {
    date: "ONGOING",
    title: "Mengembangkan bisnis digital",
    description:
      "Mengeksplorasi cara usaha makanan rumahan memanfaatkan kehadiran digital, informasi yang jelas, dan alur kerja online yang sederhana.",
    type: "Business",
  },
  {
    date: "ALWAYS",
    title: "Belajar lewat berkarya",
    description: "Mengubah rasa ingin tahu menjadi eksperimen, menguji ide, dan belajar melalui proyek nyata.",
    type: "Learning",
  },
];

const GALLERY_STYLES = ["gallery-blue", "gallery-green", "gallery-yellow", "gallery-lilac"];

const FALLBACK_GALLERY: Gallery[] = [
  { number: "01", title: "Eksplorasi antarmuka", caption: "Mengeksplorasi tampilan yang rapi dan fungsional.", style: "gallery-blue", symbol: "⌘" },
  { number: "02", title: "Berpikir sistematis", caption: "Menyederhanakan alur kerja yang kompleks.", style: "gallery-green", symbol: "◫" },
  { number: "03", title: "Eksperimen kecil", caption: "Mengubah ide menjadi prototipe.", style: "gallery-yellow", symbol: "✳" },
  { number: "04", title: "Detail produk", caption: "Hal kecil juga berarti.", style: "gallery-lilac", symbol: "＋" },
];

/* -------------------------------------------------------------------------- */
/* Row → view-model mapping                                                    */
/* -------------------------------------------------------------------------- */

const metaOf = (row: PortfolioRow): JsonRecord => (isRecord(row.metadata) ? row.metadata : {});
const bodyOf = (row: PortfolioRow): JsonRecord => (isRecord(row.body) ? row.body : {});

function mapSocials(value: unknown): SocialLink[] {
  if (!Array.isArray(value)) return [{ label: "GitHub", url: "https://github.com/rikiiskandar-net" }];
  return value
    .filter(isRecord)
    .map((item) => ({ label: text(item.label, "Social"), url: safeUrl(item.url) }))
    .filter((item) => item.url)
    .slice(0, 8);
}

function mapProfile(row: PortfolioRow | undefined): Profile {
  const meta = row ? metaOf(row) : {};
  const email = typeof meta.email === "string" && EMAIL_PATTERN.test(meta.email) ? meta.email : "hello@rikiiskandar.my.id";
  const skills = stringList(meta.skills, 8);

  return {
    name: text(meta.name, row?.title || "Riki Iskandar"),
    headline: text(meta.headline, row?.excerpt || "Penggemar produk digital"),
    bio: text(row ? bodyOf(row).text : undefined, FALLBACK_BIO),
    email,
    location: text(meta.location, "IDN"),
    tagline: text(meta.tagline, "Terus berkarya"),
    skills: skills.length ? skills : DEFAULT_SKILLS,
    avatarUrl: safeImageUrl(meta.avatarUrl) || undefined,
    coverUrl: safeImageUrl(meta.coverUrl) || undefined,
    socials: mapSocials(meta.socialLinks),
  };
}

function mapProjects(rows: PortfolioRow[]): Project[] {
  if (!rows.length) return FALLBACK_PROJECTS;
  return rows.map((row, index) => {
    const meta = metaOf(row);
    return {
      number: pad(index),
      name: row.title,
      type: text(meta.type, "Proyek digital"),
      status: text(meta.status, "Dalam pengembangan"),
      description: text(bodyOf(row).text, row.excerpt),
      stack: stringList(meta.stack),
      className: text(meta.className, index === 0 ? "project-featured" : ""),
      mark: text(meta.mark, row.title.slice(0, 2).toUpperCase()),
      href: safeUrl(meta.href) || undefined,
      imageUrl: safeImageUrl(meta.imageUrl) || undefined,
    };
  });
}

function mapJourney(rows: PortfolioRow[]): Journey[] {
  if (!rows.length) return FALLBACK_JOURNEY;
  return rows.map((row) => {
    const meta = metaOf(row);
    return {
      date: text(meta.date, row.published_at ? new Date(row.published_at).toLocaleDateString("id-ID") : "UPDATE"),
      title: row.title,
      description: text(bodyOf(row).text, row.excerpt),
      type: text(meta.category, "Development"),
      imageUrl: safeImageUrl(meta.imageUrl) || undefined,
    };
  });
}

function mapGallery(rows: PortfolioRow[]): Gallery[] {
  if (!rows.length) return FALLBACK_GALLERY;
  return rows.map((row, index) => {
    const meta = metaOf(row);
    return {
      number: pad(index),
      title: row.title,
      caption: row.excerpt,
      style: text(meta.style, GALLERY_STYLES[index % GALLERY_STYLES.length]),
      symbol: text(meta.symbol, "✳"),
      imageUrl: safeImageUrl(meta.imageUrl) || undefined,
    };
  });
}

function mapJournal(rows: PortfolioRow[]): Journal[] {
  return rows.map((row) => ({
    title: row.title,
    excerpt: text(bodyOf(row).text, row.excerpt),
    slug: row.slug,
    imageUrl: safeImageUrl(metaOf(row).imageUrl) || undefined,
  }));
}

export function buildPortfolioViewModel(rows: PortfolioRow[]): PortfolioViewModel {
  const ofType = (type: string) => rows.filter((row) => row.content_type === type);

  return {
    profile: mapProfile(rows.find((row) => row.content_type === "profile")),
    projects: mapProjects(ofType("project")),
    journey: mapJourney(ofType("development_log")),
    gallery: mapGallery(ofType("gallery")),
    journal: mapJournal(ofType("journal")),
  };
}
