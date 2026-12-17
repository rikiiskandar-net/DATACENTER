# Admin Profile

## Profile
- `/profile` provides the administrator identity and editable display name/phone fields.
- Email, role, account status, and identity IDs are not editable from profile forms.

## Avatar
- Avatar files use public `profile-avatars` bucket because they are identity imagery rendered in the dashboard shell.
- Public downloads are intentional; Storage RLS restricts insert/update/delete to the authenticated user's `<auth.uid()>/avatar` object.
- Bucket limit is 2 MiB and allowlist is JPG/PNG/WebP. Client decodes and validates dimensions before upload.
- `user_profiles.avatar_url` stores canonical object path only; DB CHECK constraint binds it to the profile row UUID.

## Email and security
- Email changes use Supabase Auth `updateUser` and a verified callback at `/auth/callback?flow=email-change`; a DB trigger syncs confirmed Auth email to `user_profiles.email`.
- Password updates are processed by Supabase Auth from an authenticated, server-authorized session.
- TOTP MFA uses Supabase Auth enroll/challenge/verify/unenroll APIs. Login challenges verified TOTP factors, and server authorization enforces AAL2.
- Other sessions are revoked with `auth.signOut({scope:"others"})`. Full device inventory is not exposed through the current SDK surface, so UI does not invent one.
- Sensitive security operations append audit events through server-only admin client.
