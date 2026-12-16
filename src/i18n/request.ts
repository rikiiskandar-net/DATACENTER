import { getRequestConfig } from "next-intl/server";
import { cookies } from "next/headers";

export default getRequestConfig(async () => {
  const cookieStore = await cookies();
  const locale = cookieStore.get("NEXT_LOCALE")?.value === "id" ? "id" : "en";
  const messages = locale === "id"
    ? (await import("../messages/id.json")).default
    : (await import("../messages/en.json")).default;

  return { locale, messages };
});
