# DATACENTER Bug Hunter Audit — 20 December 2026

## Scope

The audit covered the current `main` source, server actions, authorization boundaries, Supabase grants/RLS, Storage policies, database advisors, migration history, Vercel Production deployment metadata, and recent runtime error clusters.

Baseline commit: `1817591bf75aaa61f1c79f65af5635e00f4aa954`.

## Confirmed fixes in this change

- Restored Plus Jakarta Sans as the primary font. The Roboto change had retained the old Plus Jakarta Sans CSS variable name and diverged from the approved design system.
- Corrected Project Handoff revision ID validation. The previous regex matched a literal backslash sequence rather than decimal digits.
- Changed Portfolio Media deletion ordering so the database record is marked deleted before Storage removal. A Storage failure attempts to restore the metadata rather than leave an active record pointing at a missing object.
- Verified that Portfolio Revision restore actually updates a content row before reporting success.
- Added affected-row checks to Documents rename, favorite, trash, and restore operations; update timestamps are now refreshed consistently.
- Serialized Documents autosave completion so Done does not navigate away while a save is still in flight; edits made during an in-flight save are flushed before navigation.
- Prevented stale asynchronous Documents filter responses from overwriting a more recent filter selection.
- Changed Activity Bell to read the append-only audit feed through the privileged server client only after the `dashboard.read` permission check.
- Added affected-row checks to Project Environment and Integration deletion and Admin Invitation revocation.
- Added supporting indexes for 13 uncovered foreign-key columns.

## Database and security observations

- RLS is enabled on all 23 public application tables.
- The 18 tables reported as `rls_enabled_no_policy` are intentionally restricted from `anon` and `authenticated` table access and are accessed through authorized server-side service-role operations. Do not add broad client policies to silence this informational advisor.
- `user_profiles` authenticated column-level UPDATE grants are limited to `display_name`, `phone_number`, and `avatar_url`; account status and role assignment are not user-editable.
- Portfolio media is publicly readable by design. Upload and mutation operations remain server-authorized and use signed uploads.
- The audit log is append-only and its direct client access is revoked.
- The 13 unindexed foreign-key advisor findings were cleared by migration `20261220_foreign_key_supporting_indexes.sql`.
- The performance advisor now reports unused indexes. This is expected for newly added indexes and low-volume tables; do not remove them solely on this observation without workload evidence.
- Supabase Auth leaked-password protection remains disabled. The available project connector does not expose the Auth configuration control; enable it in Supabase Dashboard → Authentication → Settings → Password Security.

## Runtime observations

- The latest Production deployment at audit time was READY and all production aliases were assigned.
- No Production runtime error/fatal logs were returned for the latest 30-minute window.
- The 24-hour runtime error clusters contained historical errors from earlier deployments: the Portfolio empty-ID validation issue and the Server Action 1 MB upload limit. Those root causes had already been addressed by earlier changes; the clusters did not establish a current regression.

## Validation and deployment

Validation is performed through the repository's GitHub Actions quality workflow: TypeScript, ESLint, and Production build. Update this section with the final CI result, merge commit, Production deployment ID, and alias verification after release.

## Remaining engineering work

- Add automated unit and end-to-end tests for authorization, media deletion failure paths, document autosave concurrency, and invitation state transitions.
- Consider cursor pagination for Documents and Portfolio content lists before their current limits become operational constraints.
- Evaluate Supabase Auth leaked-password protection in the dashboard.
- Review the advisor's unused-index findings after the system has meaningful production query traffic.
