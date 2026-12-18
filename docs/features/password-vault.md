# Password Vault

## Purpose
A personal credential manager for DATACENTER users. The vault stores login credentials for gaming, social media, email, banking/finance, shopping, work/productivity, and custom accounts.

## Security model
- Zero-knowledge design: master password and plaintext credentials never leave the browser.
- Browser Web Crypto API uses AES-256-GCM for the random vault key and each credential payload.
- PBKDF2-HMAC-SHA-256 with 600,000 iterations derives a key-encryption key from the vault master password.
- The random 256-bit vault key is wrapped with AES-GCM and a per-vault 96-bit nonce; associated data binds the envelope to the authenticated user ID and version.
- Each record uses a fresh 96-bit AES-GCM nonce and associated data binding the ciphertext to user ID + record ID.
- Database contains only encrypted entry payloads, nonce values, KDF salt, wrapped vault key, and non-sensitive timestamps/ownership.
- Master password is never sent to server actions, persisted in browser storage, or included in logs.
- The app server authorizes the authenticated owner with password_vault.read for reads and password_vault.manage for mutations before service-role operations. These permissions are assigned to the current admin and super_admin roles and govern access to each user's own vault only. Supabase tables have RLS enabled and no anon/authenticated table grants or policies.
- Audit events contain generic action codes and resource IDs only, never credential fields or decrypted labels.
- The client keeps a non-extractable CryptoKey in memory and auto-locks after five minutes of inactivity. Refreshing the page locks the vault.

## Recovery and limitations
- There is no password reset that can decrypt the vault. If the master password is lost, the encrypted vault cannot be recovered. This MVP does not yet provide an offline recovery key; users must keep the master password in a separate secure location.
- PBKDF2 is the native Web Crypto KDF for this implementation. Review migration to Argon2id when a vetted browser-compatible implementation is adopted.
- Copy actions write to the system clipboard. The app does not clear it automatically, because doing so could overwrite newer clipboard content; clear it manually when finished. Browsers and operating systems may also retain clipboard history.
- Browser extensions, malware, compromised endpoints, and shoulder-surfing can still expose credentials after unlock.
- Do not use a shared workstation or leave the vault unlocked.

## Data model
- `password_vaults`: one envelope per Auth user; salt, wrapped key, wrap nonce, KDF iterations, crypto version.
- `password_vault_items`: owner ID, record ID, ciphertext, nonce, timestamps.
- All account labels, categories, usernames, emails, passwords, websites, notes, and favorites are inside the encrypted JSON payload. Server-side search is intentionally unavailable; search runs in the unlocked browser.

## Operations
- Route: `/password-vault`
- Navigation: Workspace → Password Vault
- Server actions: read envelope, fetch ciphertext after unlock, create envelope, save/delete ciphertext.
- Migration: `20261218_password_vault.sql`
- No credential value may be added to audit metadata, server logs, analytics, monitoring snapshots, or error messages.
