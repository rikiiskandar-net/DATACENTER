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
import { LanguageSwitcher } from "@/components/language-switcher";
import { useTranslations } from "next-intl";

const workspaceNavigation = [
  { label: "overview", href: "/overview", icon: OverviewIcon, available: true, accent: true },
  { label: "projects", href: "/projects", icon: ProjectsIcon, available: true, accent: true },
  { label: "infrastructure", href: "/infrastructure", icon: CloudIcon, available: false },
  { label: "databases", href: "/databases", icon: DatabaseIcon, available: false },
  { label: "files", href: "/files", icon: ServerIcon, available: false },
  { label: "monitoring", href: "/monitoring", icon: OverviewIcon, available: false },
  { label: "automation", href: "/automation", icon: WorkflowIcon, available: false },
  { label: "integrations", href: "/integrations", icon: BoxIcon, available: false },
  { label: "security", href: "/security", icon: SecurityIcon, available: false, accent: true },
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
  { label: "adminManagement", href: "/users", icon: UsersGroupRoundedIcon, tone: "blue" },
  { label: "auditLogs", href: "/audit-logs", icon: ClipboardListIcon, tone: "yellow" },
  { label: "commandCenter", href: "/command-center", icon: CodeIcon, available: false },
];

function isActivePath(pathname: string, href: string) {
  return pathname === href || (href !== "/overview" && pathname.startsWith(`${href}/`));
}

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const navT = useTranslations("Navigation");
  const commonT = useTranslations("Common");
  const collapsed = useSyncExternalStore(
    subscribeSidebarPreference,
    getSidebarPreference,
    getServerSidebarPreference,
  );
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, []);

  function toggleCollapsed() {
    window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(!collapsed));
    window.dispatchEvent(new Event(SIDEBAR_CHANGE_EVENT));
  }

  const currentLabel = [...workspaceNavigation, ...adminNavigation]
    .find((item) => isActivePath(pathname, item.href))?.label ?? "workspace";

  return (
    <div className={`app-shell${collapsed ? " sidebar-collapsed" : ""}`}>
      {mobileOpen && <button className="sidebar-backdrop" type="button" aria-label={commonT("closeNavigation")} onClick={() => setMobileOpen(false)} />}
      <aside className={`sidebar${mobileOpen ? " sidebar-mobile-open" : ""}`} aria-label={commonT("workspace")}>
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
            aria-label={collapsed ? commonT("expandSidebar") : commonT("collapseSidebar")}
            aria-expanded={!collapsed}
            title={collapsed ? commonT("expandSidebar") : commonT("collapseSidebar")}
          >
            {collapsed ? <AltArrowRightIcon size={18} /> : <AltArrowLeftIcon size={18} />}
          </button>
          <button className="sidebar-collapse-button mobile-sidebar-control" type="button" onClick={() => setMobileOpen(false)} aria-label={commonT("closeNavigation")}>
            <AltArrowLeftIcon size={18} />
          </button>
        </div>

        <div className="sidebar-scroll-area">
          <div className="nav-label">{commonT("workspace")}</div>
          <nav className="nav-list" aria-label={commonT("workspaceNavigation")}>
            {workspaceNavigation.map(({ label, href, icon: Icon, available = true, accent }) => {
              const active = available && isActivePath(pathname, href);
              const itemClass = `nav-link${active ? " active" : ""}${!available ? " nav-link-disabled" : ""}`;
              return available ? (
                <Link className={itemClass} href={href} key={href} onClick={() => setMobileOpen(false)} aria-current={active ? "page" : undefined} title={collapsed ? navT(label) : undefined}>
                  <Icon size={19} {...(accent ? { secondaryColor: "var(--primary)", secondaryOpacity: 0.35 } : {})} />
                  <span className="nav-link-label">{navT(label)}</span>
                  {active && <span className="nav-active-indicator" />}
                </Link>
              ) : (
                <div className={itemClass} key={href} aria-disabled="true" title={collapsed ? `${navT(label)} — ${commonT("soon")}` : undefined}>
                  <Icon size={19} />
                  <span className="nav-link-label">{navT(label)}</span>
                  <span className="nav-coming-soon">{commonT("soon")}</span>
                </div>
              );
            })}
          </nav>

          <div className="nav-label">{commonT("administration")}</div>
          <nav className="nav-list" aria-label={commonT("administrationNavigation")}>
            {adminNavigation.map(({ label, href, icon: Icon, available = true, tone }) => {
              const active = available && isActivePath(pathname, href);
              const itemClass = `nav-link${active ? " active" : ""}${!available ? " nav-link-disabled" : ""}`;
              return available ? (
                <Link className={itemClass} href={href} key={href} onClick={() => setMobileOpen(false)} aria-current={active ? "page" : undefined} title={collapsed ? label : undefined}>
                  <Icon className={tone ? `nav-icon accent-${tone}` : "nav-icon"} size={19} />
                  <span className="nav-link-label">{navT(label)}</span>
                  {active && <span className="nav-active-indicator" />}
                </Link>
              ) : (
                <div className={itemClass} key={href} aria-disabled="true" title={collapsed ? `${navT(label)} — ${commonT("soon")}` : undefined}>
                  <Icon size={19} />
                  <span className="nav-link-label">{navT(label)}</span>
                  <span className="nav-coming-soon">{commonT("soon")}</span>
                </div>
              );
            })}
          </nav>
        </div>

        <div className="sidebar-bottom">
          <div className="system-status" title={commonT("platformStatus")}>
            <span className="status-dot" />
            <span className="system-status-label">{commonT("platformStatus")}</span>
          </div>
          <div className="user-mini">
            <div className="avatar">R</div>
            <div className="user-details"><div className="user-name">{commonT("superAdministrator")}</div><div className="user-role">{commonT("superAdmin")}</div></div>
          </div>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-leading">
            <button className="icon-button mobile-menu-button" type="button" onClick={() => setMobileOpen(true)} aria-label={commonT("openNavigation")} aria-expanded={mobileOpen}>
              <HamburgerMenuIcon size={19} />
            </button>
            <div className="breadcrumb">{commonT("workspace")} <span aria-hidden="true">/</span> <strong>{navT(currentLabel)}</strong></div>
          </div>
          <div className="topbar-actions">
            <CommandPalette />
            <LanguageSwitcher />
            <ThemeToggle />
            <form action={signOut}><button className="ui-button ui-button-ghost" type="submit">{commonT("signOut")}</button></form>
          </div>
        </header>
        {children}
      </div>
    </div>
  );
}
