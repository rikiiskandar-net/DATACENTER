const BLOG_TIME_ZONE = "Asia/Jakarta";

const blogDateFormatters = {
  short: new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: BLOG_TIME_ZONE }),
  long: new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: BLOG_TIME_ZONE }),
};

export function formatBlogDate(value: string | null | undefined, style: "short" | "long" = "short") {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return blogDateFormatters[style].format(date);
}
