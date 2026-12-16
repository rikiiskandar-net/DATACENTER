import type { ReactNode } from "react";
import { requirePermission } from "@/lib/auth/authorization";
import { DashboardShell } from "@/components/dashboard-shell";

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  await requirePermission("dashboard.read");
  return <DashboardShell>{children}</DashboardShell>;
}
