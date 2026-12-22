"use client";

import { CommandIcon } from "@solar-icons/react/linear/command";
import { MagnifierIcon } from "@solar-icons/react/linear/magnifier";
import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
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
  { label: "auditLogs", group: "planned", href: "/audit-logs", enabled: true },
  { label: "systemHealth", group: "available", href: "/system-health", enabled: true },
  { label: "commandCenter", group: "planned", href: "/command-center", enabled: false },
];

export function CommandPalette({ canUseAI = false }: { canUseAI?: boolean }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const nav = useTranslations("Navigation");
  const t = useTranslations("Common");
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

  return (
    <Dialog.Root open={open} onOpenChange={(nextOpen) => { if (!nextOpen) setQuery(""); setOpen(nextOpen); }}>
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
            <input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("searchPagesActions")} aria-label={t("searchCommands")} />
            <kbd>ESC</kbd>
          </div>
          <div className="command-results">
            <div className="ui-dropdown-label">{t("navigation")}</div>
            {filtered.length ? filtered.map((action) => action.enabled ? (
              <a href={action.href} className="command-result" key={action.href} onClick={() => setOpen(false)}>
                <CommandIcon size={15} /><span>{nav(action.label)}</span><span className="command-result-group">{t(action.group)}</span>
              </a>
            ) : (
              <div className="command-result command-result-disabled" key={action.href} aria-disabled="true">
                <CommandIcon size={15} /><span>{nav(action.label)}</span><span className="command-result-group">{t(action.group)}</span>
              </div>
            )) : <p className="command-empty">{t("noMatchingCommands")}</p>}
          </div>
          <div className="command-footer">{t("commandFooter")}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
