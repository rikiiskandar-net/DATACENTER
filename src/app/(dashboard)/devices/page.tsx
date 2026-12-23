import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import { PageContainer } from "@/components/content/page-container";
import { PageHeader } from "@/components/content/page-header";
import { DeviceManager } from "@/components/devices/device-manager";
import { requirePermission } from "@/lib/auth/authorization";
import { createAdminClient } from "@/lib/supabase/admin";
import "./devices.css";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Devices | DATACENTER",
  robots: { index: false, follow: false },
};

export default async function DevicesPage() {
  const { userId } = await requirePermission("ai.use");
  const locale = await getLocale();
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("desktop_agent_devices")
    .select("id,device_name,platform,architecture,agent_version,status,last_seen_at,created_at")
    .eq("owner_id", userId)
    .order("created_at", { ascending: false });

  const isId = locale === "id";

  return (
    <PageContainer className="desktop-devices-page">
      <PageHeader
        eyebrow={isId ? "OPERASIONAL SISTEM" : "SYSTEM OPERATIONS"}
        title={isId ? "Perangkat" : "Devices"}
        description={isId
          ? "Kelola koneksi Desktop Agent antara DATACENTER dan komputer lokal."
          : "Manage Desktop Agent connections between DATACENTER and your local computers."}
      />
      <DeviceManager devices={data ?? []} locale={locale} loadFailed={Boolean(error)} checkedAt={Date.now()} />
    </PageContainer>
  );
}
