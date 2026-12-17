import type {Metadata} from "next";
import {redirect} from "next/navigation";
import {getTranslations} from "next-intl/server";
import {LanguageSwitcher} from "@/components/language-switcher";
import {createClient} from "@/lib/supabase/server";
import {MfaChallenge} from "../mfa-challenge";
export const metadata:Metadata={title:"Verify sign-in",robots:{index:false,follow:false}};
export default async function LoginMfaPage(){const sb=await createClient(),[{data:user,error:userError},{data:assurance}]=await Promise.all([sb.auth.getUser(),sb.auth.mfa.getAuthenticatorAssuranceLevel()]);if(userError||!user.user)redirect("/login");if(assurance?.currentLevel==="aal2")redirect("/overview");const t=await getTranslations("Auth");return <main className="auth-page"><section className="auth-card" aria-labelledby="mfa-title"><div className="auth-brand"><span className="auth-brand-mark">D</span><span>DATACENTER</span><LanguageSwitcher/></div><div className="auth-heading"><p className="eyebrow">{t("privatePlatform")}</p><h1 id="mfa-title">{t("mfaTitle")}</h1><p>{t("mfaDescription")}</p></div><MfaChallenge/></section></main>;}