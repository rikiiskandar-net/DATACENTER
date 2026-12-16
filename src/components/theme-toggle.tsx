"use client";

import { MonitorIcon } from "@solar-icons/react/linear/monitor";
import { MoonIcon } from "@solar-icons/react/linear/moon";
import { SunIcon } from "@solar-icons/react/linear/sun";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";

export function ThemeToggle() {
  const { setTheme, theme } = useTheme();
  const mounted = useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false,
  );

  if (!mounted) {
    return <div className="theme-toggle-placeholder" aria-hidden="true" />;
  }

  const nextTheme = theme === "light" ? "dark" : theme === "dark" ? "system" : "light";
  const Icon = theme === "light" ? SunIcon : theme === "dark" ? MoonIcon : MonitorIcon;

  return (
    <button
      className="icon-button"
      type="button"
      onClick={() => setTheme(nextTheme)}
      aria-label={`Theme: ${theme}. Switch to ${nextTheme} theme`}
      title={`Theme: ${theme}`}
    >
      <Icon size={18} strokeWidth={1.8} />
    </button>
  );
}
