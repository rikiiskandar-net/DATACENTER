import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Sign in",
  robots: { index: false, follow: false },
};

export default function LoginPage() {
  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="login-title">
        <div className="auth-brand">
          <span className="auth-brand-mark">D</span>
          <span>DATACENTER</span>
        </div>
        <div className="auth-heading">
          <p className="eyebrow">Private operations platform</p>
          <h1 id="login-title">Welcome back</h1>
          <p>Sign in with an account invited by your platform administrator.</p>
        </div>
        <LoginForm />
        <p className="auth-footnote">Access is restricted. Public account registration is disabled.</p>
      </section>
    </main>
  );
}
