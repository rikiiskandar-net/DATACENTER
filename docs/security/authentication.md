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
