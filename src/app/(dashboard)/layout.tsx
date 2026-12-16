import type { ReactNode } from "react";
import { requirePermission } from "@/lib/auth/authorization";

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  await requirePermission("dashboard.read");
  return children;
}
