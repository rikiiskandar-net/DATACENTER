const ITERATIONS = 600_000;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

export type VaultEnvelope = {
  salt: string;
  wrapped_key: string;
  wrap_iv: string;
  kdf_iterations: number;
  crypto_version: number;
};

export type VaultEntryPayload = {
  service: string;
  category: string;
  username: string;
  email: string;
  password: string;
  website: string;
  notes: string;
  favorite: boolean;
};

export type EncryptedVaultEntry = {
  id: string;
  ciphertext: string;
  iv: string;
  created_at: string;
  updated_at: string;
};

function toBase64(bytes: Uint8Array) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

function fromBase64(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

async function deriveWrappingKey(passphrase: string, salt: Uint8Array<ArrayBuffer>, iterations: number) {
  const material = await crypto.subtle.importKey("raw", encoder.encode(passphrase), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["wrapKey", "unwrapKey"],
  );
}

function envelopeAad(userId: string) {
  return encoder.encode(`DATACENTER:PasswordVault:Key:v1:${userId}`);
}

function entryAad(userId: string, entryId: string) {
  return encoder.encode(`DATACENTER:PasswordVault:Entry:v1:${userId}:${entryId}`);
}

export async function createVaultKeys(passphrase: string, userId: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const wrapIv = crypto.getRandomValues(new Uint8Array(12));
  const wrappingKey = await deriveWrappingKey(passphrase, salt, ITERATIONS);
  const vaultKey = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
  const wrappedKey = await crypto.subtle.wrapKey("raw", vaultKey, wrappingKey, {
    name: "AES-GCM",
    iv: wrapIv,
    additionalData: envelopeAad(userId),
  });

  return {
    key: await crypto.subtle.importKey("raw", await crypto.subtle.exportKey("raw", vaultKey), { name: "AES-GCM" }, false, ["encrypt", "decrypt"]),
    envelope: {
      salt: toBase64(salt),
      wrappedKey: toBase64(new Uint8Array(wrappedKey)),
      wrapIv: toBase64(wrapIv),
    },
  };
}

export async function unlockVault(passphrase: string, envelope: VaultEnvelope, userId: string) {
  if (envelope.crypto_version !== 1 || envelope.kdf_iterations !== ITERATIONS) {
    throw new Error("Unsupported vault encryption version.");
  }
  const wrappingKey = await deriveWrappingKey(passphrase, fromBase64(envelope.salt), envelope.kdf_iterations);
  return crypto.subtle.unwrapKey(
    "raw",
    fromBase64(envelope.wrapped_key),
    wrappingKey,
    { name: "AES-GCM", iv: fromBase64(envelope.wrap_iv), additionalData: envelopeAad(userId) },
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function encryptEntry(key: CryptoKey, userId: string, id: string, payload: VaultEntryPayload) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: entryAad(userId, id) },
    key,
    encoder.encode(JSON.stringify(payload)),
  );
  return { ciphertext: toBase64(new Uint8Array(ciphertext)), iv: toBase64(iv) };
}

export async function decryptEntry(key: CryptoKey, userId: string, entry: EncryptedVaultEntry): Promise<VaultEntryPayload> {
  const plaintext = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: fromBase64(entry.iv), additionalData: entryAad(userId, entry.id) },
    key,
    fromBase64(entry.ciphertext),
  );
  const value = JSON.parse(decoder.decode(plaintext)) as VaultEntryPayload;
  if (!value || typeof value.service !== "string" || typeof value.password !== "string") {
    throw new Error("Vault entry format is invalid.");
  }
  return value;
}

export function validateVaultPayload(value: VaultEntryPayload) {
  return Boolean(
    value.service.trim() &&
    value.service.length <= 100 &&
    value.username.length <= 254 &&
    value.email.length <= 254 &&
    value.password.length <= 2048 &&
    value.website.length <= 2048 &&
    value.notes.length <= 8000 &&
    ["gaming", "social", "email", "banking", "shopping", "work", "other"].includes(value.category),
  );
}
