"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { login, type LoginState } from "./actions";

const initialState: LoginState = { error: null };

export function LoginForm() {
  const [state, formAction, pending] = useActionState(login, initialState);
  const t = useTranslations("Auth");

  return (
    <form action={formAction} className="auth-form">
      <label className="auth-label" htmlFor="email">{t("email")}</label>
      <input className="ui-input auth-input" id="email" name="email" type="email" autoComplete="username" placeholder="name@example.com" required maxLength={254} />
      <label className="auth-label" htmlFor="password">{t("password")}</label>
      <input className="ui-input auth-input" id="password" name="password" type="password" autoComplete="current-password" placeholder={t("passwordPlaceholder")} required maxLength={128} />
      {state.error ? <p className="auth-error" role="alert">{t(state.error)}</p> : null}
      <button className="ui-button ui-button-primary auth-submit" type="submit" disabled={pending}>{pending ? t("signingIn") : t("signIn")}</button>
    </form>
  );
}
