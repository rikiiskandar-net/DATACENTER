import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Access restricted",
  robots: { index: false, follow: false },
};

export default function AccessDeniedPage() {
  return (
    <main className="auth-page">
      <section className="auth-card auth-message-card">
        <div className="auth-brand">
          <span className="auth-brand-mark">D</span>
          <span>DATACENTER</span>
        </div>
        <p className="eyebrow">Access control</p>
        <h1>Access is not available</h1>
        <p className="auth-message">
          Your account is authenticated, but it is not currently active or does not have an
          administrator role assigned. Contact the platform Super Admin.
        </p>
        <Link className="ui-button ui-button-outline auth-submit auth-link" href="/login">
          Return to sign in
        </Link>
      </section>
    </main>
  );
}
