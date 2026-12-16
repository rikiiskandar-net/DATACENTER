"use client";

import { CommandIcon } from "@solar-icons/react/linear/command";
import { MagnifierIcon } from "@solar-icons/react/linear/magnifier";
import { useEffect, useMemo, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";

const actions = [
  { label: "Overview", group: "Available", href: "/", enabled: true },
  { label: "Projects", group: "Planned module", href: "/projects", enabled: false },
  { label: "Infrastructure", group: "Planned module", href: "/infrastructure", enabled: false },
  { label: "Databases", group: "Planned module", href: "/databases", enabled: false },
  { label: "Files", group: "Planned module", href: "/files", enabled: false },
  { label: "Monitoring", group: "Planned module", href: "/monitoring", enabled: false },
  { label: "Automation", group: "Planned module", href: "/automation", enabled: false },
  { label: "Integrations", group: "Planned module", href: "/integrations", enabled: false },
  { label: "Security", group: "Planned module", href: "/security", enabled: false },
  { label: "Audit Logs", group: "Planned module", href: "/audit-logs", enabled: false },
  { label: "Command Center", group: "Planned module", href: "/command-center", enabled: false },
  { label: "Settings", group: "Planned module", href: "/settings", enabled: false },
];

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const filtered = useMemo(
    () => actions.filter((action) => action.label.toLowerCase().includes(query.toLowerCase())),
    [query],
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
    <Dialog.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) setQuery("");
        setOpen(nextOpen);
      }}
    >
      <Dialog.Trigger asChild>
        <button type="button" className="search-box command-trigger" aria-label="Open command palette">
          <MagnifierIcon size={15} /><span>Search anything...</span><kbd className="search-shortcut">Ctrl K</kbd>
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="ui-dialog-overlay command-overlay" />
        <Dialog.Content className="command-dialog" aria-describedby="command-description">
          <Dialog.Title className="sr-only">Command palette</Dialog.Title>
          <Dialog.Description id="command-description" className="sr-only">Search and navigate DATACENTER modules.</Dialog.Description>
          <div className="command-search">
            <MagnifierIcon size={18} />
            <input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search pages and actions..." aria-label="Search commands" />
            <kbd>ESC</kbd>
          </div>
          <div className="command-results">
            <div className="ui-dropdown-label">Navigation</div>
            {filtered.length ? filtered.map((action) => action.enabled ? (
              <a href={action.href} className="command-result" key={action.href} onClick={() => setOpen(false)}>
                <CommandIcon size={15} /><span>{action.label}</span><span className="command-result-group">{action.group}</span>
              </a>
            ) : (
              <div className="command-result command-result-disabled" key={action.href} aria-disabled="true">
                <CommandIcon size={15} /><span>{action.label}</span><span className="command-result-group">{action.group}</span>
              </div>
            )) : <p className="command-empty">No matching commands.</p>}
          </div>
          <div className="command-footer">Navigate with your keyboard · Press Esc to close</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
