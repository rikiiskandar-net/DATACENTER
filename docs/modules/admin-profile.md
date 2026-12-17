# Admin Profile

## Scope

The first profile foundation provides the signed-in administrator with a self-service identity page at `/profile`.

- Profile Hero: display name, authenticated email, assigned role, account status, and a shortened account ID.
- Personal information: editable display name and optional phone number.
- Account overview: role, account status, account creation date, and last sign-in timestamp.
- Email is read-only in this phase. Email changes must use a verified Supabase Auth flow.
- Avatar uses an initials fallback. Image upload is intentionally deferred until a private ownership-scoped Storage policy and upload lifecycle are implemented.

## Data and authorization

- Supabase Auth remains the source of identity and email.
- `public.user_profiles` remains the source of application profile fields.
- Role and account status are displayed from the existing RBAC/profile records; the profile page cannot modify either.
- The update action first calls `requirePermission("dashboard.read")`, then updates only the caller's own row through the session-bound Supabase client.
- RLS policy `Users can update their own profile fields` enforces `auth.uid() = id`.
- Authenticated users receive column-level UPDATE privileges only for `display_name` and `phone_number`. They cannot change `email`, `account_status`, `avatar_url`, or identity IDs.
- Phone number is optional and validated both in the server action and by a database CHECK constraint.

## Files

- `src/app/(dashboard)/profile/page.tsx`
- `src/app/(dashboard)/profile/actions.ts`
- `src/app/(dashboard)/profile/profile.module.css`
- `src/app/(dashboard)/layout.tsx`
- `src/components/dashboard-shell.tsx`
- `src/messages/id.json`
- `src/messages/en.json`
- `supabase/migrations/20261217_admin_profile_foundation.sql`

## Deferred work

1. Secure avatar upload and storage ownership policies.
2. Verified email change flow.
3. Security & sessions page (MFA, active sessions, password update).
4. Permissions detail and audit activity panels.
5. Profile preference settings.
