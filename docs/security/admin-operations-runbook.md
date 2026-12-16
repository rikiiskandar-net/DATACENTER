# Administrator Operations Runbook

## Required server environment

Configure these variables in the Vercel project and local development environment:

- `NEXT_PUBLIC_SUPABASE_URL`: the DATACENTER Supabase project URL.
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: the publishable key used by browser/server SSR clients.
- `SUPABASE_SECRET_KEY`: the Supabase secret key used only by server-only administrative operations.
- `NEXT_PUBLIC_SITE_URL`: the canonical origin of this DATACENTER deployment, without a trailing slash.

Never commit real credentials. Never rename `SUPABASE_SECRET_KEY` to a `NEXT_PUBLIC_*` variable.

## Supabase Auth configuration

1. Set the Auth Site URL to the canonical DATACENTER origin.
2. Add the exact callback URL `<NEXT_PUBLIC_SITE_URL>/auth/callback` to the allowed redirect URLs.
3. Keep public sign-up disabled.
4. Keep email confirmation enabled for invited accounts.
5. Configure the project email provider and verify delivery before inviting an administrator.

## Invite lifecycle

1. A Super Admin with `users.manage` submits an email address.
2. The server creates a pending invitation for the built-in `admin` role and stores only a SHA-256 hash of a high-entropy one-time token.
3. Supabase Auth sends the invitation email. The raw token is included only in the callback redirect.
4. The callback exchanges the PKCE code and requires a confirmed email.
5. A service-role-only database function locks and validates the invitation, email, expiry, one-time token hash, and fixed Admin role. In one database transaction it activates the profile, assigns the role, marks the invitation accepted, and writes the audit event.
6. Replayed, revoked, expired, mismatched, or otherwise invalid invitations are rejected.

The invitation id stored in Auth user metadata is only a lookup reference. It is not an authorization claim.

## Administrator controls

- Super Admin accounts cannot be modified through Admin Management.
- An administrator cannot modify their own account through these actions.
- Granting Admin preserves other role assignments.
- Deactivation sets the profile to `suspended` and bans the Supabase Auth user.
- A suspended account is denied by the server-side permission guard even if a valid session cookie remains.
- A pending invitation can be revoked; the database acceptance function rejects it after revocation.

## Audit history

- The Audit Logs page requires `audit.read`.
- Audit entries are read through the server-only admin client after authorization.
- Browser roles have no direct access to the audit table.
- Database triggers reject UPDATE and DELETE; the service role also has UPDATE, DELETE, and TRUNCATE revoked.
- The UI exposes only an allowlist of metadata keys.
- Current UI displays the latest 100 entries; pagination/export are not yet implemented.

## Pre-production verification

- Confirm the required environment variables exist in the correct Vercel environments.
- Confirm the callback URL is in Supabase Auth's redirect allowlist.
- Send a test invitation to an email address controlled by the project owner.
- Verify successful acceptance, assigned Admin role, and the corresponding audit event.
- Verify replay, wrong email, expired token, and revoked invitation are rejected.
- Verify Admin can read but cannot manage other administrators.
- Verify a suspended user is denied server-side.
- Verify Super Admin cannot be demoted or deactivated from the Admin Management UI.
- Verify audit rows cannot be updated, deleted, or truncated by the application service role.
