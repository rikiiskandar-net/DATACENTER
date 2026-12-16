# Authentication and Authorization

## Identity
DATACENTER uses Supabase Auth with email and password. Public registration is disabled; accounts are created or invited by an authorized administrator.

## Session handling
- Browser and server sessions use cookie-based SSR through `@supabase/ssr`.
- `src/proxy.ts` refreshes cookies and verifies JWT claims using `auth.getClaims()`.
- Server Components and Server Actions use the server client from `src/lib/supabase/server.ts`.
- Never trust `getSession()` or user-editable `user_metadata` for server-side authorization.

## Dashboard authorization
The dashboard layout independently verifies:
1. A valid JWT with `auth.getClaims()`.
2. An active row in `public.user_profiles`.
3. An assigned `super_admin` or `admin` role in `public.user_roles`.

A valid login alone does not grant dashboard access. Authorization remains server-side.

## Data access
Authenticated users receive SELECT privileges on their own profile and role assignment rows. The roles table is readable only when a role is assigned to the current user. RLS remains enabled.

## Environment
Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in local and Vercel environments. Never place a Supabase secret/service-role key in a `NEXT_PUBLIC_*` variable or browser bundle.

## Operational follow-up
The initial Super Admin assignment is a separate, audited bootstrap operation. Do not promote users based on email-domain checks, sign-in success, or user metadata.
