"use server";

import "server-only";

import { requirePermission } from "@/lib/auth/authorization";
import { createAdminClient } from "@/lib/supabase/admin";

const MAX_CIPHERTEXT_LENGTH = 64_000;
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

function validBase64(value: unknown, min: number, max: number): value is string {
  return typeof value === "string" && value.length >= min && value.length <= max && BASE64.test(value);
}

function validId(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

async function audit(userId: string, action: string, resourceId?: string) {
  const admin = createAdminClient();
  await admin.from("audit_logs").insert({
    actor_id: userId,
    action,
    resource_type: "password_vault",
    resource_id: resourceId ?? null,
    outcome: "success",
    metadata: {},
  });
}

export async function getVaultSnapshot() {
  const { userId } = await requirePermission("password_vault.read");
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("password_vaults")
    .select("user_id,salt,wrapped_key,wrap_iv,kdf_iterations,crypto_version,created_at,updated_at")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw new Error("Vault status could not be loaded.");
  return { userId, vault: data };
}

export async function getVaultEntries() {
  const { userId } = await requirePermission("password_vault.read");
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("password_vault_items")
    .select("id,ciphertext,iv,created_at,updated_at")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false })
    .limit(500);

  if (error) throw new Error("Vault entries could not be loaded.");
  return { entries: data ?? [] };
}

export async function createVaultEnvelope(input: {
  salt: string;
  wrappedKey: string;
  wrapIv: string;
}) {
  const { userId } = await requirePermission("password_vault.manage");
  if (!validBase64(input?.salt, 20, 32) || !validBase64(input?.wrappedKey, 40, 128) || !validBase64(input?.wrapIv, 16, 24)) {
    throw new Error("Invalid vault encryption envelope.");
  }

  const admin = createAdminClient();
  const { error } = await admin.from("password_vaults").insert({
    user_id: userId,
    salt: input.salt,
    wrapped_key: input.wrappedKey,
    wrap_iv: input.wrapIv,
    kdf_iterations: 600000,
    crypto_version: 1,
  });

  if (error) {
    if (error.code === "23505") throw new Error("A vault already exists for this account.");
    throw new Error("Vault setup could not be completed.");
  }
  await audit(userId, "password_vault.created");
  return { success: true };
}

export async function saveVaultEntry(input: {
  id: string;
  ciphertext: string;
  iv: string;
}) {
  const { userId } = await requirePermission("password_vault.manage");
  if (!validId(input?.id) || !validBase64(input?.ciphertext, 24, MAX_CIPHERTEXT_LENGTH) || !validBase64(input?.iv, 16, 24)) {
    throw new Error("Invalid encrypted vault entry.");
  }

  const admin = createAdminClient();
  const { data: existing } = await admin
    .from("password_vault_items")
    .select("id")
    .eq("id", input.id)
    .eq("user_id", userId)
    .maybeSingle();

  const now = new Date().toISOString();
  if (existing) {
    const { error } = await admin.from("password_vault_items")
      .update({ ciphertext: input.ciphertext, iv: input.iv, updated_at: now })
      .eq("id", input.id)
      .eq("user_id", userId);
    if (error) throw new Error("Encrypted entry could not be updated.");
    await audit(userId, "password_vault.entry_updated", input.id);
  } else {
    const { error } = await admin.from("password_vault_items").insert({
      id: input.id,
      user_id: userId,
      ciphertext: input.ciphertext,
      iv: input.iv,
      created_at: now,
      updated_at: now,
    });
    if (error) throw new Error("Encrypted entry could not be saved.");
    await audit(userId, "password_vault.entry_created", input.id);
  }

  return { success: true };
}

export async function deleteVaultEntry(id: string) {
  const { userId } = await requirePermission("password_vault.manage");
  if (!validId(id)) throw new Error("Invalid vault entry.");
  const admin = createAdminClient();
  const { error, count } = await admin.from("password_vault_items")
    .delete({ count: "exact" })
    .eq("id", id)
    .eq("user_id", userId);
  if (error || count === 0) throw new Error("Vault entry could not be deleted.");
  await audit(userId, "password_vault.entry_deleted", id);
  return { success: true };
}
