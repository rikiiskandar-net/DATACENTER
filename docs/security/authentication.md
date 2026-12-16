# Authentication and Authorization

## Identity
DATACENTER uses Supabase Auth with email and password. Public registration is disabled; accounts are created or invited by an authorized administrator.

## Session handling
- Browser and server sessions use cookie-based SSR through `@supabase/ssr`.
- `src/proxy.ts` refreshes cookies and verifies JWT claims using `auth.getClaims()`.
- Server Components and Server Actions use the server client from `src/lib/supabase/server.ts`.
- Never trust `getSession()` or user-editable `user_metadata` for server-side authorization.

## Dashboard authorization
The dashboard layout calls the server-only `requirePermission("dashboard.read")` guard. It independently verifies:
1. A valid JWT with `auth.getClaims()`.
2. An active row in `public.user_profiles`.
3. At least one role assignment in `public.user_roles`.
4. The requested permission through `public.role_permissions` and `public.permissions`.

A valid login alone does not grant dashboard access. Authorization remains server-side. Feature pages and Server Actions must call `requirePermission()` with their own permission code; hiding a navigation item is not an authorization control.

## Permission data access
Authenticated users can read only:
- Their own profile and role assignments.
- Roles assigned to them.
- Permission grants attached to their assigned roles.
- Permission definitions attached to those grants.

RLS remains enabled on all exposed tables. The policies do not grant authenticated users write access to roles or permission assignments.

## Environment
Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in local and Vercel environments. Never place a Supabase secret/service-role key in a `NEXT_PUBLIC_*` variable or browser bundle.

## Operational follow-up
The initial Super Admin assignment is a separate, audited bootstrap operation. Do not promote users based on email-domain checks, sign-in success, or user metadata.


## Administrator management
- The administrator directory and Auth Admin API are accessed only through `src/lib/supabase/admin.ts`, which requires the server-only `SUPABASE_SECRET_KEY`.
- Never expose this key through a `NEXT_PUBLIC_*` variable or client component.
- New invitations always target the built-in `admin` role. The UI and server action do not offer Super Admin promotion.
- Invitation acceptance exchanges the Supabase PKCE code and calls a database transaction that locks the invitation row and validates the one-time token hash, confirmed Auth email, pending status, expiry, and fixed Admin role before activating the profile, assigning the role, marking the invitation accepted, and writing the audit event.
- The invitation id in user metadata is only a lookup reference; it is never trusted as a role or authorization claim.
- Account role changes and deactivation reject self-targeting and protect Super Admin accounts.
- Administrative actions append audit events. Audit failures are surfaced rather than silently ignored.
- Configure `NEXT_PUBLIC_SITE_URL` to the canonical application origin so invite links return to the correct callback route.


## Audit log integrity
- Audit history is stored in `public.audit_logs`.
- Browser roles have no direct table privileges; application reads use the server-only Supabase admin client after `audit.read` authorization.
- A database trigger rejects UPDATE and DELETE on audit rows, including requests made through privileged application clients.
- The audit UI displays only an allowlist of metadata fields to reduce accidental disclosure.
- The current page reads the latest 100 rows; pagination and export are follow-up capabilities.
