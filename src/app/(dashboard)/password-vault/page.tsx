import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { requirePermission } from "@/lib/auth/authorization";
import { createAdminClient } from "@/lib/supabase/admin";
import { PasswordVault } from "./password-vault-client";
import type { VaultEnvelope } from "./crypto";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Vault");
  return { title: `${t("title")} | DATACENTER`, robots: { index: false, follow: false } };
}

export default async function PasswordVaultPage() {
  const { userId } = await requirePermission("password_vault.read");
  const admin = createAdminClient();
  const { data, error } = await admin.from("password_vaults")
    .select("salt,wrapped_key,wrap_iv,kdf_iterations,crypto_version")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error("Password vault could not be loaded.");

  const envelope: VaultEnvelope | null = data ? {
    salt: data.salt,
    wrapped_key: data.wrapped_key,
    wrap_iv: data.wrap_iv,
    kdf_iterations: data.kdf_iterations,
    crypto_version: data.crypto_version,
  } : null;

  return <PasswordVault userId={userId} envelope={envelope} />;
}
