# System Health Center

## Purpose

The System Health Center reports the health of DATACENTER itself. It is separate from project/infrastructure inventory and is read-only.

## Current scope

- Live PostgreSQL connectivity and response latency through a privileged server-side RPC.
- Database size, current/active connections, configured max connections, public table count.
- RLS coverage and public tables exposed to API roles without RLS.
- Supabase Storage bucket/object counts and aggregate object metadata size.
- Current Vercel runtime environment, region and deployment commit context.
- Explicitly unknown provider-level checks where runtime credentials/API access are not configured.

## Security

- Route requires the existing `system.read` permission.
- `system.read` is granted to the Super Admin role only in the initial rollout.
- `get_system_health_metrics()` is SECURITY DEFINER with an empty search_path and fully-qualified catalog references.
- EXECUTE is revoked from PUBLIC, anon and authenticated; granted only to service_role.
- The service-role key remains server-only. The RPC returns aggregate operational metrics only; no secrets, object names, user data or connection strings.
- The page is dynamic and reads a fresh snapshot per request.
- No database or storage mutations are performed.

## Known limitations

- Database/storage quota and billing limits are not inferred from current usage. They remain unavailable until a supported provider-level usage source is connected.
- Vercel Management API is not connected to the application runtime; deployment history and aggregated runtime errors are therefore not displayed as live data.
- Supabase Platform Advisor/Auth settings are not queried from runtime. Checks such as leaked-password protection require platform-level access.
- This first version does not persist historical metrics or create alerts; it displays a live snapshot only.
- Storage usage is calculated from `storage.objects.metadata.size`; this is metadata-derived usage, not a replacement for provider billing metrics.

## Route

- `/system-health`

## Future work

1. Add a least-privilege Vercel read-only token through server-side environment configuration.
2. Connect Supabase Management API for provider usage and Auth configuration checks.
3. Add scheduled snapshots, history charts and alert thresholds.
4. Add runtime health/error aggregation with plan-aware retention.
5. Add automated browser and access-control tests.


## Vercel Management API integration

- Server-only adapter: `src/lib/vercel/health.ts`.
- Reads project metadata and the latest five Production deployment records from Vercel REST API.
- Uses `VERCEL_TOKEN`, `VERCEL_TEAM_ID`, and `VERCEL_PROJECT_ID`; credentials are never sent to the client.
- Requests use a six-second timeout and `cache: "no-store"`; failures are represented as unavailable, not healthy.
- Read-only scope: no deployments, domains, environment variables, or project settings are modified.
- The Vercel token must be a least-privilege read-only token configured directly in Vercel Project Environment Variables. Never paste it into chat or commit it.
- Runtime error aggregation and build logs remain future work; this integration reports deployment state/history only.

Deployment timestamps are normalized from the Vercel deployment list response (`created`) and detail response (`createdAt`).

## Supabase Management API integration

- Server-only adapter: `src/lib/supabase/platform-health.ts`.
- Uses `SUPABASE_ACCESS_TOKEN` and the project ref parsed from `NEXT_PUBLIC_SUPABASE_URL` (or optional `SUPABASE_PROJECT_REF`).
- Reads the Prometheus Metrics API, Security/Performance Advisor endpoints, and provisioned database disk attributes (disk size in GB).
- The token must be a **scoped personal access token** restricted to this project with **Logs: Read**, **Advisors: Read**, and **Disk Config: Read** only. Scoped PATs are currently in public alpha and availability may vary by account; do not substitute a classic account-wide token.
- Configure the token as a Sensitive environment variable in Vercel for Production and Preview. Never paste it into chat or commit it.
- Advisor endpoints are experimental and may change; failures are reported as unavailable/partial rather than healthy.
- Metric samples are summarized by count and detected metric families/categories; raw metric payloads are not stored or sent to the browser.
- All Management API calls are GET-only, with an eight-second timeout and no-store caching.
- No schema migration or data/configuration mutation is required.
