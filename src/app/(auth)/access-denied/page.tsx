import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LanguageSwitcher } from "@/components/language-switcher";

export const metadata: Metadata = { title: "Access restricted", robots: { index: false, follow: false } };

export default async function AccessDeniedPage() {
  const t = await getTranslations("Auth");
  return (
    <main className="auth-page">
      <section className="auth-card auth-message-card">
        <div className="auth-brand"><span className="auth-brand-mark">D</span><span>DATACENTER</span><LanguageSwitcher /></div>
        <p className="eyebrow">{t("accessControl")}</p>
        <h1>{t("accessUnavailable")}</h1>
        <p className="auth-message">{t("accessDeniedDescription")}</p>
        <Link className="ui-button ui-button-outline auth-submit auth-link" href="/login">{t("returnToSignIn")}</Link>
      </section>
    </main>
  );
}
