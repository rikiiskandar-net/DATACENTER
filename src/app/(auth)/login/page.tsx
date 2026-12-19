import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { LanguageSwitcher } from "@/components/language-switcher";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in", robots: { index: false, follow: false } };

export default async function LoginPage() {
  const t = await getTranslations("Auth");
  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="login-title">
        <div className="auth-brand"><span className="auth-brand-mark">D</span><span>DATACENTER</span><LanguageSwitcher /></div>
        <div className="auth-heading">
          <p className="eyebrow">{t("privatePlatform")}</p>
          <h1 id="login-title">{t("welcome")}</h1>
          <p>{t("loginDescription")}</p>
        </div>
        <LoginForm />
        <p className="auth-footnote">{t("restricted")}</p>
      </section>
    </main>
  );
}
