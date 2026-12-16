"use client";

import { useActionState } from "react";
import { login, type LoginState } from "./actions";

const initialState: LoginState = { error: null };

export function LoginForm() {
  const [state, formAction, pending] = useActionState(login, initialState);

  return (
    <form action={formAction} className="auth-form">
      <label className="auth-label" htmlFor="email">Email address</label>
      <input
        className="ui-input auth-input"
        id="email"
        name="email"
        type="email"
        autoComplete="username"
        placeholder="name@example.com"
        required
        maxLength={254}
      />

      <label className="auth-label" htmlFor="password">Password</label>
      <input
        className="ui-input auth-input"
        id="password"
        name="password"
        type="password"
        autoComplete="current-password"
        placeholder="Enter your password"
        required
        maxLength={128}
      />

      {state.error ? <p className="auth-error" role="alert">{state.error}</p> : null}

      <button className="ui-button ui-button-primary auth-submit" type="submit" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
