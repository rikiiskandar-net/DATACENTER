# Authentication and Authorization

Supabase Auth is the identity provider. Cookie-based SSR uses `@supabase/ssr`; the proxy refreshes sessions. Authorization is enforced by `requirePermission` against active profile, RBAC roles, and permissions. Never trust user metadata or `getSession()` for server authorization.

## MFA
- TOTP enrollment, verification, and unenrollment use Supabase Auth MFA APIs.
- Login checks `getAuthenticatorAssuranceLevel()` and routes users requiring AAL2 to `/login/mfa`.
- `requirePermission()` and `hasPermission()` enforce AAL2 server-side. Client UI alone is not an authorization boundary.
- Keep MFA challenge page outside protected dashboard route group.
