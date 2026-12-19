"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { ShieldCheckIcon } from "@solar-icons/react/bold-duotone/shield-check";
import { GamepadIcon } from "@solar-icons/react/linear/gamepad";
import { UsersGroupRoundedIcon } from "@solar-icons/react/linear/users-group-rounded";
import { ClipboardListIcon } from "@solar-icons/react/linear/clipboard-list";
import { DatabaseIcon } from "@solar-icons/react/linear/database";
import { BoxIcon } from "@solar-icons/react/linear/box";
import { WorkflowIcon } from "@solar-icons/react/linear/workflow";
import { CloudIcon } from "@solar-icons/react/linear/cloud";
import { LockPasswordIcon } from "@solar-icons/react/linear/lock-password";
import { EyeIcon } from "@solar-icons/react/linear/eye";
import { EyeClosedIcon } from "@solar-icons/react/linear/eye-closed";
import { CopyIcon } from "@solar-icons/react/linear/copy";
import { AddCircleIcon } from "@solar-icons/react/linear/add-circle";
import { MagnifierIcon } from "@solar-icons/react/linear/magnifier";
import { PenIcon } from "@solar-icons/react/linear/pen";
import { WidgetIcon as GridIcon } from "@solar-icons/react/bold-duotone/widget";
import { createVaultEnvelope, deleteVaultEntry, getVaultEntries, saveVaultEntry } from "./actions";
import { createVaultKeys, decryptEntry, encryptEntry, unlockVault, validateVaultPayload, type EncryptedVaultEntry, type VaultEntryPayload, type VaultEnvelope } from "./crypto";
import styles from "./password-vault.module.css";

type Category = "gaming" | "social" | "email" | "banking" | "shopping" | "work" | "other";
type Entry = EncryptedVaultEntry & { payload: VaultEntryPayload };
type IconComponent = React.ComponentType<{ size?: number; className?: string }>;

const categoryIcons: Record<Category, IconComponent> = {
  gaming: GamepadIcon,
  social: UsersGroupRoundedIcon,
  email: ClipboardListIcon,
  banking: DatabaseIcon,
  shopping: BoxIcon,
  work: WorkflowIcon,
  other: CloudIcon,
};

const emptyPayload = (): VaultEntryPayload => ({
  service: "", category: "social", username: "", email: "", password: "", website: "", notes: "", favorite: false,
});

export function PasswordVault({ userId, envelope }: { userId: string; envelope: VaultEnvelope | null }) {
  const t = useTranslations("Vault");
  const locale = useLocale();
  const [key, setKey] = useState<CryptoKey | null>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [busy, setBusy] = useState(false);
  const [passphrase, setPassphrase] = useState("");
  const [confirmPassphrase, setConfirmPassphrase] = useState("");
  const [showPassphrase, setShowPassphrase] = useState(false);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Entry | null>(null);
  const [form, setForm] = useState<VaultEntryPayload>(emptyPayload);
  const [visiblePasswords, setVisiblePasswords] = useState<string[]>([]);
  const lastActivity = useRef(0);
  const [detail, setDetail] = useState<Entry | null>(null);
  const formRef = useRef<HTMLElement>(null);
  const isSetup = !envelope;

  const lock = useCallback(() => {
    setKey(null);
    setEntries([]);
    setVisiblePasswords([]);
    setDetail(null);
    setPassphrase("");
    setConfirmPassphrase("");
  }, []);

  useEffect(() => {
    if (!key) return;
    const resetActivity = () => { lastActivity.current = Date.now(); };
    const events = ["pointerdown", "keydown", "touchstart"];
    events.forEach((event) => window.addEventListener(event, resetActivity, { passive: true }));
    const timer = window.setInterval(() => {
      if (Date.now() - lastActivity.current > 5 * 60 * 1000) {
        lock();
        toast.info(t("autoLocked"));
      }
    }, 15_000);
    return () => {
      events.forEach((event) => window.removeEventListener(event, resetActivity));
      window.clearInterval(timer);
    };
  }, [key, lock, t]);

  const unlock = async () => {
    if (passphrase.length < 12) {
      toast.error(t("passphraseMinimum"));
      return;
    }
    setBusy(true);
    try {
      if (isSetup) {
        if (passphrase !== confirmPassphrase) throw new Error(t("passphraseMismatch"));
        const result = await createVaultKeys(passphrase, userId);
        await createVaultEnvelope({
          salt: result.envelope.salt,
          wrappedKey: result.envelope.wrappedKey,
          wrapIv: result.envelope.wrapIv,
        });
        toast.success(t("vaultCreated"));
        window.location.reload();
        return;
      }
      const unlockedKey = await unlockVault(passphrase, envelope, userId);
      const response = await getVaultEntries();
      const decrypted = await Promise.all(response.entries.map(async (entry) => ({
        ...entry,
        payload: await decryptEntry(unlockedKey, userId, entry),
      })));
      setKey(unlockedKey);
      setEntries(decrypted);
      setPassphrase("");
      lastActivity.current = Date.now();
      toast.success(t("vaultUnlocked"));
    } catch (error) {
      toast.error(error instanceof Error && error.message === t("passphraseMismatch") ? error.message : t("unlockFailed"));
    } finally {
      setBusy(false);
    }
  };

  const filteredEntries = useMemo(() => entries.filter((entry) => {
    const query = search.trim().toLowerCase();
    const matchesQuery = !query || [
      entry.payload.service, entry.payload.username, entry.payload.email, entry.payload.website,
    ].some((value) => value.toLowerCase().includes(query));
    const matchesCategory = category === "all" || entry.payload.category === category;
    return matchesQuery && matchesCategory;
  }).sort((a, b) => Number(b.payload.favorite) - Number(a.payload.favorite) || a.payload.service.localeCompare(b.payload.service)), [entries, search, category]);

  const counts = useMemo(() => ({
    total: entries.length,
    banking: entries.filter((entry) => entry.payload.category === "banking").length,
    favorites: entries.filter((entry) => entry.payload.favorite).length,
  }), [entries]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyPayload());
    setShowForm(true);
    window.setTimeout(() => formRef.current?.querySelector<HTMLInputElement>("input")?.focus(), 50);
  };

  const openEdit = (entry: Entry) => {
    setEditing(entry);
    setForm({ ...entry.payload });
    setDetail(null);
    setShowForm(true);
  };

  const save = async () => {
    if (!key || !validateVaultPayload(form)) {
      toast.error(t("formInvalid"));
      return;
    }
    setBusy(true);
    try {
      const id = editing?.id ?? crypto.randomUUID();
      const encrypted = await encryptEntry(key, userId, id, form);
      await saveVaultEntry({ id, ...encrypted });
      const now = new Date().toISOString();
      const next: Entry = {
        id,
        ...encrypted,
        created_at: editing?.created_at ?? now,
        updated_at: now,
        payload: { ...form },
      };
      setEntries((current) => [next, ...current.filter((entry) => entry.id !== id)]);
      setShowForm(false);
      setEditing(null);
      setForm(emptyPayload());
      toast.success(t("entrySaved"));
    } catch {
      toast.error(t("saveFailed"));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (entry: Entry) => {
    if (!window.confirm(t("deleteConfirm", { name: entry.payload.service }))) return;
    setBusy(true);
    try {
      await deleteVaultEntry(entry.id);
      setEntries((current) => current.filter((item) => item.id !== entry.id));
      setDetail(null);
      toast.success(t("entryDeleted"));
    } catch {
      toast.error(t("deleteFailed"));
    } finally {
      setBusy(false);
    }
  };

  const copy = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(t("copied", { label }));
    } catch {
      toast.error(t("copyFailed"));
    }
  };

  const formatDate = (value: string) => new Date(value).toLocaleDateString(locale === "id" ? "id-ID" : "en-US", { day: "numeric", month: "short", year: "numeric" });
  const categoryLabel = (value: string) => t(`category.${value as Category}`);
  const CategoryIcon = (value: Category) => categoryIcons[value] ?? CloudIcon;

  return (
    <main className={`content ${styles.page}`}>
      <header className={styles.header}>
        <div>
          <div className={styles.eyebrow}><ShieldCheckIcon size={15} /> {t("eyebrow")}</div>
          <h1>{t("title")}</h1>
          <p>{t("description")}</p>
        </div>
        {key ? <button className={styles.lockButton} type="button" onClick={lock}><LockPasswordIcon size={16} /> {t("lockVault")}</button> : null}
      </header>

      {!key ? (
        <section className={styles.lockPanel}>
          <div className={styles.lockIcon}><LockPasswordIcon size={27} /></div>
          <div className={styles.lockCopy}>
            <span className={styles.lockEyebrow}>{isSetup ? t("setupEyebrow") : t("lockedEyebrow")}</span>
            <h2>{isSetup ? t("setupTitle") : t("lockedTitle")}</h2>
            <p>{isSetup ? t("setupDescription") : t("lockedDescription")}</p>
          </div>
          <div className={styles.passphraseForm}>
            <label>
              {t("masterPassword")}
              <div className={styles.passphraseInputWrap}>
                <input
                  type={showPassphrase ? "text" : "password"}
                  autoComplete="new-password"
                  value={passphrase}
                  onChange={(event) => setPassphrase(event.target.value)}
                  minLength={12}
                  maxLength={256}
                />
                <button
                  type="button"
                  className={styles.passphraseToggle}
                  onClick={() => setShowPassphrase((prev) => !prev)}
                  aria-label={showPassphrase ? "Hide passphrase" : "Show passphrase"}
                >
                  {showPassphrase ? <EyeClosedIcon size={16} /> : <EyeIcon size={16} />}
                </button>
              </div>
            </label>
            {isSetup ? <label>{t("confirmMasterPassword")}<input type={showPassphrase ? "text" : "password"} autoComplete="new-password" value={confirmPassphrase} onChange={(event) => setConfirmPassphrase(event.target.value)} minLength={12} maxLength={256} /></label> : null}
            <button className={styles.primaryButton} type="button" onClick={unlock} disabled={busy || passphrase.length < 12 || (isSetup && !confirmPassphrase)}>{busy ? t("working") : isSetup ? t("createVault") : t("unlockVault")}</button>
            {isSetup ? <div className={styles.recoveryWarning}><ShieldCheckIcon size={16} /><span>{t("recoveryWarning")}</span></div> : <span className={styles.lockHint}>{t("autoLockHint")}</span>}
          </div>
        </section>
      ) : (
        <>
          <section className={styles.metrics}>
            <article className={styles.metricCard}><span className={styles.metricIcon + " " + styles.blue}><LockPasswordIcon size={18} /></span><div><small>{t("totalAccounts")}</small><strong>{counts.total}</strong></div></article>
            <article className={styles.metricCard}><span className={styles.metricIcon + " " + styles.green}><ShieldCheckIcon size={18} /></span><div><small>{t("vaultStatus")}</small><strong className={styles.secureValue}>{t("protected")}</strong></div></article>
            <article className={styles.metricCard}><span className={styles.metricIcon + " " + styles.yellow}><DatabaseIcon size={18} /></span><div><small>{t("bankingAccounts")}</small><strong>{counts.banking}</strong></div></article>
            <article className={styles.metricCard}><span className={styles.metricIcon + " " + styles.purple}><ClipboardListIcon size={18} /></span><div><small>{t("favoriteAccounts")}</small><strong>{counts.favorites}</strong></div></article>
          </section>

          <section className={styles.toolbar}>
            <div className={styles.searchBox}><MagnifierIcon size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t("searchPlaceholder")} aria-label={t("searchPlaceholder")} /></div>
            <div className={styles.toolbarActions}>
              <select value={category} onChange={(event) => setCategory(event.target.value)} aria-label={t("filterCategory")}>
                <option value="all">{t("allCategories")}</option>
                {(["gaming", "social", "email", "banking", "shopping", "work", "other"] as Category[]).map((item) => <option key={item} value={item}>{categoryLabel(item)}</option>)}
              </select>
              <div className={styles.viewSwitch} aria-label={t("viewMode")}>
                <button type="button" className={view === "grid" ? styles.viewActive : ""} onClick={() => setView("grid")} aria-label={t("cardView")}><GridIcon size={17} /></button>
                <button type="button" className={view === "list" ? styles.viewActive : ""} onClick={() => setView("list")} aria-label={t("tableView")}><ClipboardListIcon size={17} /></button>
              </div>
              <button className={styles.primaryButton + " " + styles.addButton} type="button" onClick={openCreate}><AddCircleIcon size={17} /> {t("addAccount")}</button>
            </div>
          </section>

          {filteredEntries.length ? (
            view === "grid" ? (
              <section className={styles.cardGrid} aria-label={t("accountList")}>
                {filteredEntries.map((entry) => {
                  const Icon = CategoryIcon(entry.payload.category as Category);
                  return <article className={styles.accountCard} key={entry.id}>
                    <button className={styles.cardMain} type="button" onClick={() => setDetail(entry)}>
                      <span className={styles.accountIcon} data-category={entry.payload.category}><Icon size={21} /></span>
                      <span className={styles.accountCopy}><strong>{entry.payload.service}</strong><small>{entry.payload.email || entry.payload.username || t("noUsername")}</small></span>
                      {entry.payload.favorite ? <span className={styles.favoriteMark}>★</span> : null}
                    </button>
                    <div className={styles.cardFooter}><span>{categoryLabel(entry.payload.category)}</span><button type="button" onClick={() => openEdit(entry)} aria-label={t("editAccount")}><PenIcon size={15} /></button></div>
                  </article>;
                })}
              </section>
            ) : (
              <div className={styles.tableWrap}><table className={styles.table}><thead><tr><th>{t("service")}</th><th>{t("categoryLabel")}</th><th>{t("usernameLabel")}</th><th>{t("updatedLabel")}</th><th>{t("actionsLabel")}</th></tr></thead><tbody>
                {filteredEntries.map((entry) => {
                  const Icon = CategoryIcon(entry.payload.category as Category);
                  return <tr key={entry.id}><td><button className={styles.tableService} type="button" onClick={() => setDetail(entry)}><span className={styles.accountIcon} data-category={entry.payload.category}><Icon size={17} /></span>{entry.payload.service}</button></td><td>{categoryLabel(entry.payload.category)}</td><td>{entry.payload.email || entry.payload.username || "—"}</td><td>{formatDate(entry.updated_at)}</td><td><button className={styles.iconAction} type="button" onClick={() => openEdit(entry)} aria-label={t("editAccount")}><PenIcon size={15} /></button></td></tr>;
                })}
              </tbody></table></div>
            )
          ) : (
            <section className={styles.emptyState}><span className={styles.emptyIcon}><LockPasswordIcon size={25} /></span><strong>{entries.length ? t("noMatchingAccounts") : t("emptyTitle")}</strong><p>{entries.length ? t("noMatchingDescription") : t("emptyDescription")}</p>{!entries.length ? <button className={styles.primaryButton} type="button" onClick={openCreate}><AddCircleIcon size={16} /> {t("addFirstAccount")}</button> : null}</section>
          )}
        </>
      )}

      {showForm ? <div className={styles.modalBackdrop} role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowForm(false); }}>
        <section className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="vault-form-title" ref={formRef}>
          <header className={styles.modalHeader}><div><span className={styles.eyebrow}>{t("formEyebrow")}</span><h2 id="vault-form-title">{editing ? t("editTitle") : t("newTitle")}</h2></div><button type="button" className={styles.closeButton} onClick={() => setShowForm(false)} aria-label={t("close")}>×</button></header>
          <div className={styles.formGrid}>
            <label className={styles.fullField}>{t("serviceName")}<input autoFocus value={form.service} onChange={(event) => setForm({ ...form, service: event.target.value })} maxLength={100} placeholder={t("servicePlaceholder")} /></label>
            <label>{t("categoryLabel")}<select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>{(["gaming", "social", "email", "banking", "shopping", "work", "other"] as Category[]).map((item) => <option key={item} value={item}>{categoryLabel(item)}</option>)}</select></label>
            <label>{t("website")}<input value={form.website} onChange={(event) => setForm({ ...form, website: event.target.value })} maxLength={2048} placeholder="https://" /></label>
            <label>{t("username")}<input value={form.username} onChange={(event) => setForm({ ...form, username: event.target.value })} maxLength={254} autoComplete="off" /></label>
            <label>{t("email")}<input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} maxLength={254} autoComplete="off" /></label>
            <label className={styles.fullField}>{t("password")}<input type="password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} maxLength={2048} autoComplete="new-password" /></label>
            <label className={styles.fullField}>{t("notes")}<textarea value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} maxLength={8000} rows={3} /></label>
            <label className={styles.favoriteField}><input type="checkbox" checked={form.favorite} onChange={(event) => setForm({ ...form, favorite: event.target.checked })} /> {t("favorite")}</label>
          </div>
          <footer className={styles.modalFooter}><span>{t("encryptedBeforeSave")}</span><div><button type="button" className={styles.secondaryButton} onClick={() => setShowForm(false)}>{t("cancel")}</button><button type="button" className={styles.primaryButton} onClick={save} disabled={busy || !form.service.trim()}>{busy ? t("working") : t("saveAccount")}</button></div></footer>
        </section>
      </div> : null}

      {detail ? <div className={styles.modalBackdrop} role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setDetail(null); }}>
        <section className={styles.detailModal} role="dialog" aria-modal="true" aria-labelledby="vault-detail-title">
          <header className={styles.modalHeader}><div className={styles.detailIdentity}><span className={styles.accountIcon} data-category={detail.payload.category}>{(() => { const Icon = CategoryIcon(detail.payload.category as Category); return <Icon size={21} />; })()}</span><div><span className={styles.eyebrow}>{categoryLabel(detail.payload.category)}</span><h2 id="vault-detail-title">{detail.payload.service}</h2></div></div><button type="button" className={styles.closeButton} onClick={() => setDetail(null)} aria-label={t("close")}>×</button></header>
          <div className={styles.detailRows}>
            <div><span>{t("username")}</span><strong>{detail.payload.username || "—"}</strong>{detail.payload.username ? <button type="button" onClick={() => copy(detail.payload.username, t("username"))}><CopyIcon size={15} /></button> : null}</div>
            <div><span>{t("email")}</span><strong>{detail.payload.email || "—"}</strong>{detail.payload.email ? <button type="button" onClick={() => copy(detail.payload.email, t("email"))}><CopyIcon size={15} /></button> : null}</div>
            <div><span>{t("password")}</span><strong className={styles.secretValue}>{visiblePasswords.includes(detail.id) ? detail.payload.password : "••••••••••••"}</strong><button type="button" onClick={() => setVisiblePasswords((items) => items.includes(detail.id) ? items.filter((id) => id !== detail.id) : [...items, detail.id])} aria-label={t("togglePassword")}>{visiblePasswords.includes(detail.id) ? <EyeClosedIcon size={15} /> : <EyeIcon size={15} />}</button><button type="button" onClick={() => copy(detail.payload.password, t("password"))}><CopyIcon size={15} /></button></div>
            <div><span>{t("website")}</span><strong>{detail.payload.website || "—"}</strong>{detail.payload.website ? <button type="button" onClick={() => copy(detail.payload.website, t("website"))}><CopyIcon size={15} /></button> : null}</div>
            {detail.payload.notes ? <div className={styles.notesRow}><span>{t("notes")}</span><p>{detail.payload.notes}</p></div> : null}
          </div>
          <footer className={styles.modalFooter}><span>{t("lastUpdated", { date: formatDate(detail.updated_at) })}</span><div><button type="button" className={styles.dangerButton} onClick={() => remove(detail)}>{t("delete")}</button><button type="button" className={styles.primaryButton} onClick={() => openEdit(detail)}><PenIcon size={15} /> {t("edit")}</button></div></footer>
        </section>
      </div> : null}
    </main>
  );
}
