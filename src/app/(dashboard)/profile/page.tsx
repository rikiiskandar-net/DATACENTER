import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheckIcon as ShieldCheckBoldIcon } from "@solar-icons/react/bold/shield-check";
import { ShieldCheckIcon } from "@solar-icons/react/linear/shield-check";
import { UserIcon } from "@solar-icons/react/bold/user";
import { AltArrowRightIcon } from "@solar-icons/react/linear/alt-arrow-right";
import { AvatarUpload } from "./avatar-upload";
import { CopyIdButton } from "./copy-id-button";
import { ProfileToast } from "./profile-toast";
import { SubmitButton } from "./submit-button";
import { getLocale, getTranslations } from "next-intl/server";
import { PageContainer } from "@/components/content/page-container";
import { PageHeader } from "@/components/content/page-header";
import { requirePermission } from "@/lib/auth/authorization";
import { createClient } from "@/lib/supabase/server";
import { updateProfile } from "./actions";
import styles from "./profile.module.css";

export const metadata: Metadata = {
  title: "Admin Profile | DATACENTER",
  robots: { index: false, follow: false },
};

type Params = Promise<{ notice?: string; error?: string }>;
type Role = { code: string; name: string };
type RoleRelation = Role | Role[] | null;

function relationArray(relation: RoleRelation): Role[] {
  return relation == null ? [] : Array.isArray(relation) ? relation : [relation];
}

function formatDate(value: string | null | undefined, locale: string, fallback: string) {
  if (!value) return fallback;
  return new Intl.DateTimeFormat(locale === "id" ? "id-ID" : "en-US", {
    dateStyle: "medium",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
}

export default async function ProfilePage({ searchParams }: { searchParams: Params }) {
  const { userId } = await requirePermission("dashboard.read");
  const [t, locale, params] = await Promise.all([
    getTranslations("Profile"),
    getLocale(),
    searchParams,
  ]);
  const supabase = await createClient();

  const [{ data: authResult, error: authError }, { data: profile, error: profileError }, { data: assignments, error: rolesError }] =
    await Promise.all([
      supabase.auth.getUser(),
      supabase.from("user_profiles")
        .select("id,display_name,email,avatar_url,phone_number,account_status,created_at,updated_at")
        .eq("id", userId)
        .single(),
      supabase.from("user_roles")
        .select("roles!inner(code,name)")
        .eq("user_id", userId),
    ]);

  if (authError || profileError || rolesError || !authResult.user || !profile) {
    throw new Error("The current administrator profile could not be loaded.");
  }

  const roles = (assignments ?? []).flatMap((assignment) =>
    relationArray(assignment.roles as RoleRelation),
  );
  const primaryRole = roles.find((role) => role.code === "super_admin") ?? roles[0];
  const email = authResult.user.email ?? profile.email ?? "";
  const displayName = profile.display_name?.trim() || email;
  const initial = displayName.charAt(0).toUpperCase() || "U";
  const avatarUrl = profile.avatar_url ? supabase.storage.from("profile-avatars").getPublicUrl(profile.avatar_url).data.publicUrl : null;
  const statusLabel = profile.account_status === "active"
    ? t("active")
    : profile.account_status === "suspended"
      ? t("suspended")
      : t("pending");
  const statusClass = profile.account_status === "active"
    ? styles.statusActive
    : profile.account_status === "suspended"
      ? styles.statusSuspended
      : styles.statusPending;
  const roleLabel = primaryRole?.code === "super_admin"
    ? t("superAdmin")
    : primaryRole?.code === "admin"
      ? t("admin")
      : primaryRole?.name ?? t("notAvailable");

  const errors: Record<string, string> = {
    "invalid-name": t("invalidName"),
    "invalid-phone": t("invalidPhone"),
    "save-failed": t("saveFailed"),
  };

  return (
    <PageContainer className={styles.page}>
      <PageHeader
        eyebrow={t("eyebrow")}
        title={t("title")}
        description={t("description")}
      />

      <ProfileToast
        noticeMessage={params.notice === "saved" ? t("saved") : null}
        errorMessage={params.error ? (errors[params.error] ?? t("saveFailed")) : null}
      />

      {params.error ? <div className={styles.alertError} role="alert">{errors[params.error] ?? t("saveFailed")}</div> : null}
      {params.notice === "saved" ? <div className={styles.alertSuccess} role="status">{t("saved")}</div> : null}

      <section className={styles.hero} aria-label={t("heroLabel")}>
        <div className={styles.heroIdentity}>
          <AvatarUpload currentUrl={avatarUrl} fallback={initial} avatarClassName={styles.avatar} />
          <div className={styles.heroCopy}>
            <span className={styles.heroEyebrow}>{t("heroLabel")}</span>
            <h2>{displayName}</h2>
            <p>{email}</p>
            <div className={styles.heroBadges}>
              <span className={styles.roleBadge}>{roleLabel}</span>
              <span className={`${styles.statusBadge} ${statusClass}`}><span />{statusLabel}</span>
            </div>
          </div>
        </div>
        <div className={styles.heroMeta}>
          <span>{t("accountId")}</span>
          <div className={styles.heroMetaActions}>
            <strong title={profile.id}>{profile.id.slice(0, 8)}…{profile.id.slice(-4)}</strong>
            <CopyIdButton value={profile.id} className={styles.copyBtn} />
          </div>
        </div>
      </section>

      <nav className={styles.tabsBar} aria-label="Profile sections">
        <Link href="/profile" className={`${styles.tabItem} ${styles.tabActive}`} aria-current="page">
          <UserIcon size={16} />
          <span>{t("personalTitle")}</span>
        </Link>
        <Link href="/profile/security" className={styles.tabItem}>
          <ShieldCheckIcon size={16} />
          <span>{t("openSecurity")}</span>
        </Link>
      </nav>

      <div className={styles.contentGrid}>
        <section className={styles.card}>
          <div className={styles.cardHeading}>
            <div>
              <h2>{t("personalTitle")}</h2>
              <p>{t("personalDescription")}</p>
            </div>
            <span className={styles.sectionIndex}>01</span>
          </div>

          <form action={updateProfile} className={styles.form}>
            <div className={styles.field}>
              <label htmlFor="displayName">{t("displayName")}</label>
              <input
                id="displayName"
                name="displayName"
                className="ui-input"
                type="text"
                autoComplete="name"
                maxLength={80}
                defaultValue={profile.display_name ?? ""}
                placeholder={t("displayNamePlaceholder")}
                required
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="phoneNumber">{t("phone")}</label>
              <input
                id="phoneNumber"
                name="phoneNumber"
                className="ui-input"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                maxLength={32}
                defaultValue={profile.phone_number ?? ""}
                placeholder={t("phonePlaceholder")}
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="email">{t("email")}</label>
              <input
                id="email"
                className="ui-input"
                type="email"
                value={email}
                readOnly
                aria-describedby="email-help"
              />
              <span id="email-help" className={styles.fieldHint}>{t("emailLocked")}</span>
            </div>

            <div className={styles.formFooter}>
              <span>{t("copyId")}</span>
              <SubmitButton label={t("save")} />
            </div>
          </form>
        </section>

        <aside className={styles.sideColumn}>
          <section className={styles.card}>
            <div className={styles.cardHeading}>
              <div>
                <h2>{t("accountTitle")}</h2>
                <p>{t("accountDescription")}</p>
              </div>
            </div>
            <dl className={styles.details}>
              <div><dt>{t("role")}</dt><dd>{roleLabel}</dd></div>
              <div><dt>{t("accountStatus")}</dt><dd><span className={`${styles.statusBadge} ${statusClass}`}><span />{statusLabel}</span></dd></div>
              <div><dt>{t("joined")}</dt><dd>{formatDate(profile.created_at, locale, t("notAvailable"))}</dd></div>
              <div><dt>{t("lastLogin")}</dt><dd>{formatDate(authResult.user.last_sign_in_at, locale, t("notAvailable"))}</dd></div>
            </dl>
          </section>

          <section className={styles.securityNote}>
            <span className={styles.securityMark}>✓</span>
            <div>
              <h3>{t("securityNoteTitle")}</h3>
              <p>{t("securityNote")}</p>
            </div>
          </section>

          <Link href="/profile/security" className={styles.quickCard}>
            <div className={styles.quickCardIcon}>
              <ShieldCheckBoldIcon size={20} />
            </div>
            <div className={styles.quickCardBody}>
              <h3>{t("openSecurity")}</h3>
              <p>MFA, session security &amp; password</p>
            </div>
            <AltArrowRightIcon size={18} className={styles.quickCardArrow} />
          </Link>
        </aside>
      </div>
    </PageContainer>
  );
}
