"use client";

import { useEffect, useSyncExternalStore, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { AltArrowLeftIcon } from "@solar-icons/react/linear/alt-arrow-left";
import { AltArrowRightIcon } from "@solar-icons/react/linear/alt-arrow-right";
import { HamburgerMenuIcon } from "@solar-icons/react/linear/hamburger-menu";
import { WidgetIcon as OverviewIcon } from "@solar-icons/react/bold-duotone/widget";
import { FolderIcon as ProjectsIcon } from "@solar-icons/react/bold/folder";
import { CloudIcon } from "@solar-icons/react/linear/cloud";
import { DatabaseIcon } from "@solar-icons/react/linear/database";
import { ServerIcon } from "@solar-icons/react/linear/server";
import { WorkflowIcon } from "@solar-icons/react/linear/workflow";
import { BoxIcon } from "@solar-icons/react/linear/box";
import { ShieldCheckIcon as SecurityIcon } from "@solar-icons/react/bold-duotone/shield-check";
import { UsersGroupRoundedIcon } from "@solar-icons/react/bold/users-group-rounded";
import { ClipboardListIcon } from "@solar-icons/react/linear/clipboard-list";
import { CodeIcon } from "@solar-icons/react/linear/code";
import { ThemeToggle } from "@/components/theme-toggle";
import { CommandPalette } from "@/components/command-palette";
import { signOut } from "@/app/(auth)/login/actions";

const workspaceNavigation = [
  { label: "Overview", href: "/overview", icon: OverviewIcon, available: true, accent: true },
  { label: "Projects", href: "/projects", icon: ProjectsIcon, available: false },
  { label: "Infrastructure", href: "/infrastructure", icon: CloudIcon, available: false },
  { label: "Databases", href: "/databases", icon: DatabaseIcon, available: false },
  { label: "Files", href: "/files", icon: ServerIcon, available: false },
  { label: "Monitoring", href: "/monitoring", icon: OverviewIcon, available: false },
  { label: "Automation", href: "/automation", icon: WorkflowIcon, available: false },
  { label: "Integrations", href: "/integrations", icon: BoxIcon, available: false },
  { label: "Security", href: "/security", icon: SecurityIcon, available: false, accent: true },
];

const SIDEBAR_STORAGE_KEY = "datacenter.sidebar.collapsed";
const SIDEBAR_CHANGE_EVENT = "datacenter:sidebar-preference-change";

function subscribeSidebarPreference(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(SIDEBAR_CHANGE_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(SIDEBAR_CHANGE_EVENT, onStoreChange);
  };
}

function getSidebarPreference() {
  return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true";
}

function getServerSidebarPreference() {
  return false;
}

const adminNavigation = [
  { label: "Admin Management", href: "/users", icon: UsersGroupRoundedIcon },
  { label: "Audit Logs", href: "/audit-logs", icon: ClipboardListIcon },
  { label: "Command Center", href: "/command-center", icon: CodeIcon, available: false },
];

function isActivePath(pathname: string, href: string) {
  return pathname === href || (href !== "/overview" && pathname.startsWith(`${href}/`));
}

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setCollapsed(window.localStorage.getItem("datacenter.sidebar.collapsed") === "true");
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, []);

  function toggleCollapsed() {
    setCollapsed((current) => {
      const next = !current;
      window.localStorage.setItem("datacenter.sidebar.collapsed", String(next));
      return next;
    });
  }

  const currentLabel = [...workspaceNavigation, ...adminNavigation]
    .find((item) => isActivePath(pathname, item.href))?.label ?? "Workspace";

  return (
    <div className={`app-shell${collapsed ? " sidebar-collapsed" : ""}`}>
      {mobileOpen && <button className="sidebar-backdrop" type="button" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />}
      <aside className={`sidebar${mobileOpen ? " sidebar-mobile-open" : ""}`} aria-label="Sidebar navigation">
        <div className="sidebar-brand-row">
          <Link className="brand" href="/overview" aria-label="DATACENTER overview">
            <span className="brand-mark">D</span>
            <span className="brand-copy">
              <span className="brand-name">DATACENTER</span>
              <span className="brand-caption">OPERATIONS PLATFORM</span>
            </span>
          </Link>
          <button
            className="sidebar-collapse-button desktop-sidebar-control"
            type="button"
            onClick={toggleCollapsed}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <AltArrowRightIcon size={18} /> : <AltArrowLeftIcon size={18} />}
          </button>
          <button className="sidebar-collapse-button mobile-sidebar-control" type="button" onClick={() => setMobileOpen(false)} aria-label="Close sidebar">
            <AltArrowLeftIcon size={18} />
          </button>
        </div>

        <div className="sidebar-scroll-area">
          <div className="nav-label">Workspace</div>
          <nav className="nav-list" aria-label="Workspace navigation">
            {workspaceNavigation.map(({ label, href, icon: Icon, available = true, accent }) => {
              const active = available && isActivePath(pathname, href);
              const itemClass = `nav-link${active ? " active" : ""}${!available ? " nav-link-disabled" : ""}`;
              return available ? (
                <Link className={itemClass} href={href} key={href} onClick={() => setMobileOpen(false)} aria-current={active ? "page" : undefined} title={collapsed ? label : undefined}>
                  <Icon size={19} {...(accent ? { secondaryColor: "var(--primary)", secondaryOpacity: 0.35 } : {})} />
                  <span className="nav-link-label">{label}</span>
                  {active && <span className="nav-active-indicator" />}
                </Link>
              ) : (
                <div className={itemClass} key={href} aria-disabled="true" title={collapsed ? `${label} — coming soon` : undefined}>
                  <Icon size={19} />
                  <span className="nav-link-label">{label}</span>
                  <span className="nav-coming-soon">Soon</span>
                </div>
              );
            })}
          </nav>

          <div className="nav-label">Administration</div>
          <nav className="nav-list" aria-label="Administration navigation">
            {adminNavigation.map(({ label, href, icon: Icon, available = true }) => {
              const active = available && isActivePath(pathname, href);
              const itemClass = `nav-link${active ? " active" : ""}${!available ? " nav-link-disabled" : ""}`;
              return available ? (
                <Link className={itemClass} href={href} key={href} aria-current={active ? "page" : undefined} title={collapsed ? label : undefined}>
                  <Icon size={19} />
                  <span className="nav-link-label">{label}</span>
                  {active && <span className="nav-active-indicator" />}
                </Link>
              ) : (
                <div className={itemClass} key={href} aria-disabled="true" title={collapsed ? `${label} — coming soon` : undefined}>
                  <Icon size={19} />
                  <span className="nav-link-label">{label}</span>
                  <span className="nav-coming-soon">Soon</span>
                </div>
              );
            })}
          </nav>
        </div>

        <div className="sidebar-bottom">
          <div className="system-status" title="Platform foundation ready">
            <span className="status-dot" />
            <span className="system-status-label">Platform foundation ready</span>
          </div>
          <div className="user-mini">
            <div className="avatar">R</div>
            <div className="user-details"><div className="user-name">Super Administrator</div><div className="user-role">SUPER ADMIN</div></div>
          </div>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-leading">
            <button className="icon-button mobile-menu-button" type="button" onClick={() => setMobileOpen(true)} aria-label="Open navigation" aria-expanded={mobileOpen}>
              <HamburgerMenuIcon size={19} />
            </button>
            <div className="breadcrumb">Workspace <span aria-hidden="true">/</span> <strong>{currentLabel}</strong></div>
          </div>
          <div className="topbar-actions">
            <CommandPalette />
            <ThemeToggle />
            <form action={signOut}><button className="ui-button ui-button-ghost" type="submit">Sign out</button></form>
          </div>
        </header>
        {children}
      </div>
    </div>
  );
}
