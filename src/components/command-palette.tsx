"use client";

import { CommandIcon } from "@solar-icons/react/linear/command";
import { MagnifierIcon } from "@solar-icons/react/linear/magnifier";
import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import * as Dialog from "@radix-ui/react-dialog";

const actions = [
  { label: "overview", group: "available", href: "/overview", enabled: true },
  { label: "projects", group: "available", href: "/projects", enabled: true },
  { label: "aiAssistant", group: "available", href: "/ai", enabled: true },
  { label: "infrastructure", group: "planned", href: "/infrastructure", enabled: false },
  { label: "databases", group: "planned", href: "/databases", enabled: false },
  { label: "files", group: "planned", href: "/files", enabled: false },
  { label: "monitoring", group: "available", href: "/monitoring", enabled: true },
  { label: "automation", group: "planned", href: "/automation", enabled: false },
  { label: "integrations", group: "planned", href: "/integrations", enabled: false },
  { label: "security", group: "planned", href: "/security", enabled: false },
  { label: "auditLogs", group: "available", href: "/audit-logs", enabled: true },
  { label: "systemHealth", group: "available", href: "/system-health", enabled: true },
  { label: "commandCenter", group: "planned", href: "/command-center", enabled: false },
];

type SearchResult = {
  id: string;
  title: string;
  subtitle: string;
  kind: "project" | "document" | "website" | "portfolio" | "admin" | "audit";
  href: string;
};

const kindLabels: Record<SearchResult["kind"], { id: string; en: string }> = {
  project: { id: "Project", en: "Project" },
  document: { id: "Dokumen", en: "Document" },
  website: { id: "Website", en: "Website" },
  portfolio: { id: "Konten portfolio", en: "Portfolio content" },
  admin: { id: "Admin", en: "Admin" },
  audit: { id: "Audit", en: "Audit" },
};

export function CommandPalette({ canUseAI = false }: { canUseAI?: boolean }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const nav = useTranslations("Navigation");
  const t = useTranslations("Common");
  const locale = useLocale();
  const isIndonesian = locale.toLowerCase().startsWith("id");
  const filtered = useMemo(
    () => actions.filter((action) => (action.href !== "/ai" || canUseAI) && nav(action.label).toLowerCase().includes(query.toLowerCase())),
    [query, nav, canUseAI],
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((current) => !current);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    const term = query.trim();
    if (!open || term.length < 2) {
      setResults([]);
      setSearching(false);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(term)}`, {
          signal: controller.signal, headers: { Accept: "application/json" },
        });
        if (!response.ok) throw new Error("Search failed");
        const payload = await response.json() as { results?: SearchResult[] };
        if (!controller.signal.aborted) setResults(Array.isArray(payload.results) ? payload.results : []);
      } catch {
        if (!controller.signal.aborted) setResults([]);
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 220);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [query, open]);

  function close() {
    setOpen(false);
    setQuery("");
    setResults([]);
  }

  const hasGlobalSearch = query.trim().length >= 2;

  return (
    <Dialog.Root open={open} onOpenChange={(nextOpen) => { if (!nextOpen) close(); else setOpen(true); }}>
      <Dialog.Trigger asChild>
        <button type="button" className="search-box command-trigger" aria-label={t("openCommandPalette")}>
          <MagnifierIcon size={15} /><span>{t("searchAnything")}</span><kbd className="search-shortcut">Ctrl K</kbd>
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="ui-dialog-overlay command-overlay" />
        <Dialog.Content className="command-dialog" aria-describedby="command-description">
          <Dialog.Title className="sr-only">{t("commandPalette")}</Dialog.Title>
          <Dialog.Description id="command-description" className="sr-only">{t("commandDescription")}</Dialog.Description>
          <div className="command-search">
            <MagnifierIcon size={18} />
            <input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder={isIndonesian ? "Cari halaman, project, dokumen, admin…" : "Search pages, projects, documents, admins…"} aria-label={t("searchCommands")} />
            <kbd>ESC</kbd>
          </div>
          <div className="command-results">
            {!hasGlobalSearch ? <div className="ui-dropdown-label">{t("navigation")}</div> : <div className="ui-dropdown-label">{isIndonesian ? "Halaman" : "Pages"}</div>}
            {filtered.length ? filtered.map((action) => action.enabled ? (
              <a href={action.href} className="command-result" key={action.href} onClick={close}>
                <CommandIcon size={15} /><span>{nav(action.label)}</span><span className="command-result-group">{t(action.group)}</span>
              </a>
            ) : (
              <div className="command-result command-result-disabled" key={action.href} aria-disabled="true">
                <CommandIcon size={15} /><span>{nav(action.label)}</span><span className="command-result-group">{t(action.group)}</span>
              </div>
            )) : !hasGlobalSearch ? <p className="command-empty">{t("noMatchingCommands")}</p> : <p className="command-empty">{isIndonesian ? "Tidak ada halaman yang cocok." : "No matching pages."}</p>}

            {hasGlobalSearch ? (
              <>
                <div className="ui-dropdown-label">{isIndonesian ? "Hasil pencarian data" : "Data results"}</div>
                {searching ? <p className="command-empty">{isIndonesian ? "Mencari…" : "Searching…"}</p> : results.length ? results.map((result) => (
                  <a href={result.href} className="command-result" key={`${result.kind}:${result.id}`} onClick={close} title={result.subtitle || result.title}>
                    <MagnifierIcon size={15} />
                    <span>{result.title}</span>
                    <span className="command-result-group">{kindLabels[result.kind][isIndonesian ? "id" : "en"]}</span>
                  </a>
                )) : <p className="command-empty">{isIndonesian ? "Tidak ada data yang cocok atau akses tidak tersedia." : "No matching data or access is unavailable."}</p>}
              </>
            ) : null}
          </div>
          <div className="command-footer">{t("commandFooter")} · {isIndonesian ? "Pencarian mengikuti izin akses akun." : "Search respects your account permissions."}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
