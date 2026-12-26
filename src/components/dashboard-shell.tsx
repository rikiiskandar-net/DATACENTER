"use client";

import { useEffect, useSyncExternalStore, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { AltArrowLeftIcon } from "@solar-icons/react/linear/alt-arrow-left";
import { AltArrowRightIcon } from "@solar-icons/react/linear/alt-arrow-right";
import { AltArrowDownIcon } from "@solar-icons/react/linear/alt-arrow-down";
import { HamburgerMenuIcon } from "@solar-icons/react/linear/hamburger-menu";
import { WidgetIcon as OverviewIcon } from "@solar-icons/react/linear/widget";
import { FolderIcon as ProjectsIcon } from "@solar-icons/react/linear/folder";
import { CloudIcon } from "@solar-icons/react/linear/cloud";
import { DatabaseIcon } from "@solar-icons/react/linear/database";
import { ServerIcon } from "@solar-icons/react/linear/server";
import { WorkflowIcon } from "@solar-icons/react/linear/workflow";
import { BoxIcon } from "@solar-icons/react/linear/box";
import { ShieldCheckIcon as SecurityIcon } from "@solar-icons/react/linear/shield-check";
import { UsersGroupRoundedIcon } from "@solar-icons/react/linear/users-group-rounded";
import { ClipboardListIcon } from "@solar-icons/react/linear/clipboard-list";
import { DocumentTextIcon } from "@solar-icons/react/linear/document-text";
import { CodeIcon } from "@solar-icons/react/linear/code";
import { GlobeIcon } from "@solar-icons/react/linear/globe";
import { ThemeToggle } from "@/components/theme-toggle";
import { CommandPalette } from "@/components/command-palette";
import { ActivityBell } from "@/components/activity-bell";
import { signOut } from "@/app/(auth)/login/actions";
import { LanguageSwitcher } from "@/components/language-switcher";
import { useTranslations } from "next-intl";

type NavigationIcon = React.ElementType<{ size?: number; className?: string }>;
type NavigationItem = { label: string; href: string; icon: NavigationIcon; available: boolean; tone: string };
type NavigationGroup = { id: string; label: string; icon: NavigationIcon; items: NavigationItem[] };

const navigationGroups: NavigationGroup[] = [
  {
    id: "workspace",
    label: "workspaceGroup",
    icon: OverviewIcon,
    items: [
      { label: "overview", href: "/overview", icon: OverviewIcon, available: true, tone: "blue" },
      { label: "projects", href: "/projects", icon: ProjectsIcon, available: true, tone: "blue" },
      { label: "documents", href: "/documents", icon: DocumentTextIcon, available: true, tone: "blue" },
      { label: "passwordVault", href: "/password-vault", icon: SecurityIcon, available: true, tone: "green" },
      { label: "aiAssistant", href: "/ai", icon: WorkflowIcon, available: true, tone: "purple" },
    ],
  },
  {
    id: "infrastructure",
    label: "infrastructureGroup",
    icon: CloudIcon,
    items: [
      { label: "infrastructure", href: "/infrastructure", icon: CloudIcon, available: false, tone: "green" },
      { label: "databases", href: "/databases", icon: DatabaseIcon, available: false, tone: "yellow" },
      { label: "files", href: "/files", icon: ServerIcon, available: false, tone: "blue" },
    ],
  },
  {
    id: "operations",
    label: "operationsGroup",
    icon: WorkflowIcon,
    items: [
      { label: "automation", href: "/automation", icon: WorkflowIcon, available: false, tone: "yellow" },
      { label: "integrations", href: "/integrations", icon: BoxIcon, available: false, tone: "blue" },
      { label: "security", href: "/security", icon: SecurityIcon, available: false, tone: "red" },
    ],
  },
  {
    id: "webManagement",
    label: "webManagementGroup",
    icon: GlobeIcon,
    items: [
      { label: "portfolio", href: "/web-management/portfolio", icon: GlobeIcon, available: true, tone: "purple" },
      { label: "blog", href: "/web-management/blog", icon: DocumentTextIcon, available: true, tone: "blue" },
    ],
  },
  {
    id: "system",
    label: "systemOperationsGroup",
    icon: ServerIcon,
    items: [
      { label: "systemHealth", href: "/system-health", icon: SecurityIcon, available: true, tone: "green" },
      { label: "monitoring", href: "/monitoring", icon: OverviewIcon, available: true, tone: "green" },
      { label: "desktopDevices", href: "/devices", icon: ServerIcon, available: true, tone: "blue" },
    ],
  },
  {
    id: "administration",
    label: "administrationGroup",
    icon: UsersGroupRoundedIcon,
    items: [
      { label: "adminManagement", href: "/users", icon: UsersGroupRoundedIcon, available: true, tone: "blue" },
      { label: "auditLogs", href: "/audit-logs", icon: ClipboardListIcon, available: true, tone: "yellow" },
      { label: "commandCenter", href: "/command-center", icon: CodeIcon, available: false, tone: "green" },
    ],
  },
];

const SIDEBAR_STORAGE_KEY = "datacenter.sidebar.collapsed";
const SIDEBAR_GROUPS_STORAGE_KEY = "datacenter.sidebar.groups";
const DEFAULT_GROUPS_PREFERENCE = JSON.stringify({ workspace: true, infrastructure: false, operations: false, webManagement: true, system: true, administration: true });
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

function getSidebarGroupsPreference() {
  const stored = window.localStorage.getItem(SIDEBAR_GROUPS_STORAGE_KEY);
  if (!stored) return DEFAULT_GROUPS_PREFERENCE;
  try {
    const parsed: unknown = JSON.parse(stored);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return DEFAULT_GROUPS_PREFERENCE;
    const values = parsed as Record<string, unknown>;
    return JSON.stringify({
      workspace: typeof values.workspace === "boolean" ? values.workspace : true,
      infrastructure: typeof values.infrastructure === "boolean" ? values.infrastructure : false,
      operations: typeof values.operations === "boolean" ? values.operations : false,
      system: typeof values.system === "boolean" ? values.system : true,
      administration: typeof values.administration === "boolean" ? values.administration : true,
      webManagement: typeof values.webManagement === "boolean" ? values.webManagement : true,
    });
  } catch {
    return DEFAULT_GROUPS_PREFERENCE;
  }
}

function getServerSidebarGroupsPreference() {
  return DEFAULT_GROUPS_PREFERENCE;
}
function isActivePath(pathname: string, href: string) {
  return pathname === href || (href !== "/overview" && pathname.startsWith(`${href}/`));
}

type DashboardUser = { displayName: string; email: string; roleName: string; avatarUrl: string | null; canUseAI: boolean; canManageBlog: boolean };

export function DashboardShell({ children, user }: { children: React.ReactNode; user: DashboardUser }) {
  const pathname = usePathname();
  const navT = useTranslations("Navigation");
  const commonT = useTranslations("Common");
  const collapsed = useSyncExternalStore(
    subscribeSidebarPreference,
    getSidebarPreference,
    getServerSidebarPreference,
  );
  const [mobileOpen, setMobileOpen] = useState(false);
  const groupsPreference = useSyncExternalStore(subscribeSidebarPreference, getSidebarGroupsPreference, getServerSidebarGroupsPreference);
  const openGroups = JSON.parse(groupsPreference) as Record<string, boolean>;

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "b") {
        const target = event.target as HTMLElement | null;
        if (
          target &&
          (target.tagName === "INPUT" ||
            target.tagName === "TEXTAREA" ||
            target.tagName === "SELECT" ||
            target.isContentEditable)
        ) {
          return;
        }
        event.preventDefault();
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(!collapsed));
        window.dispatchEvent(new Event(SIDEBAR_CHANGE_EVENT));
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [collapsed]);

  function toggleGroup(groupId: string) {
    const next = { ...openGroups, [groupId]: !openGroups[groupId] };
    window.localStorage.setItem(SIDEBAR_GROUPS_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(SIDEBAR_CHANGE_EVENT));
  }

  function toggleCollapsed() {
    window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(!collapsed));
    window.dispatchEvent(new Event(SIDEBAR_CHANGE_EVENT));
  }

  const currentLabel = pathname.startsWith("/profile") ? "profile" : navigationGroups.flatMap((group) => group.items)
    .find((item) => isActivePath(pathname, item.href))?.label ?? "workspace";

  return (
    <div className={`app-shell${collapsed ? " sidebar-collapsed" : ""}`}>
      {mobileOpen && <button className="sidebar-backdrop" type="button" aria-label={commonT("closeNavigation")} onClick={() => setMobileOpen(false)} />}
      <aside className={`sidebar${mobileOpen ? " sidebar-mobile-open" : ""}`} aria-label={commonT("workspace")}>
        <div className="sidebar-brand-row">
          <Link className="brand" href="/overview" aria-label="DATACENTER overview">
            <span className="brand-mark" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="4" width="18" height="6" rx="2" />
                <rect x="3" y="14" width="18" height="6" rx="2" />
                <circle cx="7.5" cy="7" r="1" fill="currentColor" stroke="none" />
                <circle cx="7.5" cy="17" r="1" fill="currentColor" stroke="none" />
              </svg>
            </span>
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
          <nav className="sidebar-navigation" aria-label={commonT("workspaceNavigation")}>
            {navigationGroups
              .map((group) => ({ ...group, items: group.items.filter((item) => item.available && ((item.href !== "/ai" && item.href !== "/devices") || user.canUseAI) && (item.href !== "/web-management/blog" || user.canManageBlog)) }))
              .filter((group) => group.items.length > 0)
              .map(({ id, label, icon: GroupIcon, items }) => {
              const groupActive = items.some((item) => isActivePath(pathname, item.href));
              const expanded = Boolean(openGroups[id]);
              return (
                <section className={`nav-group${expanded ? " is-expanded" : ""}${groupActive ? " has-active-item" : ""}`} key={id}>
                  <button
                    className="nav-group-toggle"
                    type="button"
                    onClick={() => toggleGroup(id)}
                    aria-expanded={expanded}
                    aria-controls={`nav-group-${id}`}
                    title={collapsed ? navT(label) : undefined}
                  >
                    <span className="nav-group-heading-icon"><GroupIcon size={16} /></span>
                    <span className="nav-label">{navT(label)}</span>
                    <AltArrowDownIcon className="nav-group-chevron" size={15} />
                  </button>
                  <div className="nav-group-items" id={`nav-group-${id}`} aria-hidden={!expanded} inert={!expanded}>
                    <div className="nav-group-items-inner">
                      {items.map(({ label: itemLabel, href, icon: Icon, available, tone }) => {
                        const active = available && isActivePath(pathname, href);
                        const itemClass = `nav-link${active ? " active" : ""}${!available ? " nav-link-disabled" : ""}`;
                        const icon = <span className={`nav-icon-wrap accent-${tone}`}><Icon size={18} /></span>;
                        return available ? (
                          <Link className={itemClass} href={href} key={href} onClick={() => setMobileOpen(false)} aria-current={active ? "page" : undefined} title={collapsed ? navT(itemLabel) : undefined}>
                            {icon}
                            <span className="nav-link-label">{navT(itemLabel)}</span>
                            {active && <span className="nav-active-indicator" />}
                          </Link>
                        ) : (
                          <div className={itemClass} key={href} aria-disabled="true" title={collapsed ? `${navT(itemLabel)} — ${commonT("soon")}` : undefined}>
                            {icon}
                            <span className="nav-link-label">{navT(itemLabel)}</span>
                            <span className="nav-coming-soon">{commonT("soon")}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </section>
              );
            })}
          </nav>
        </div>

        <div className="sidebar-bottom">
          <div className="system-status" title={commonT("platformStatus")}>
            <span className="status-dot" />
            <span className="system-status-label">{commonT("platformStatus")}</span>
          </div>
          <Link
            className={`user-mini${pathname.startsWith("/profile") ? " active" : ""}`}
            href="/profile"
            onClick={() => setMobileOpen(false)}
            aria-current={pathname.startsWith("/profile") ? "page" : undefined}
            aria-label={`${navT("profile")}: ${user.displayName}`}
            title={navT("profile")}
          >
            <div className="avatar" style={user.avatarUrl ? {backgroundImage:`url("${user.avatarUrl}")`,backgroundSize:"cover",backgroundPosition:"center",color:"transparent"} : undefined}>{user.displayName.trim().charAt(0).toUpperCase() || user.email.charAt(0).toUpperCase() || "U"}</div>
            <div className="user-details"><div className="user-name">{user.displayName}</div><div className="user-role">{user.roleName}</div></div>
          </Link>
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
            <CommandPalette canUseAI={user.canUseAI} />
            <ActivityBell />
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
