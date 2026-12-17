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

- Database size and provisioned disk capacity are shown separately. Database size is not equivalent to physical disk usage (which also includes WAL and system files); live disk-utilization telemetry is still not displayed.
- Supabase Storage usage is derived from `storage.objects.metadata.size`. The organization-level Storage quota/billing allowance is not yet connected, so remaining quota is intentionally not estimated.
- Supabase Metrics API is beta and Advisor endpoints are experimental. They require the optional scoped PAT; unavailable or partial provider responses are shown as such.
- Advisor results are a diagnostic signal, not an automatic remediation. Findings must be reviewed before making changes.
- Historical snapshots and trend charts are implemented. Alert thresholds and notification delivery are not implemented yet.

## Route

- `/system-health`

## Future work

1. Add live disk-utilization and organization-level Storage usage/quota data where supported by the available API permissions.
2. Add alert thresholds, incident acknowledgement, and notification delivery.
3. Add runtime health/error aggregation with plan-aware retention.
4. Add automated browser and access-control tests.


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
- The token must be a **scoped personal access token** restricted to this project with **Logs: Read**, **Advisors: Read**, and **Disk Config: Read** only. Scoped PATs are generally available. Do not substitute a classic account-wide token.
- Configure the token as a Sensitive environment variable in Vercel for Production and Preview. Never paste it into chat or commit it.
- Advisor endpoints are experimental and may change; failures are reported as unavailable/partial rather than healthy.
- Metric samples are summarized by count and detected metric families/categories; raw metric payloads are not stored or sent to the browser.
- All Management API calls are GET-only, use an eight-second timeout, and cache provider responses for 60 seconds to stay within Supabase Metrics API rate limits.
- No schema migration or data/configuration mutation is required.


## Monitoring History

- Route: `/monitoring`; requires `monitoring.read` before any privileged database query.
- Table: `public.monitoring_snapshots`, with RLS enabled and no anon/authenticated grants. The application reads through the server-only Supabase admin client after permission enforcement.
- Collector: `app_private.capture_monitoring_snapshot()`, SECURITY DEFINER with an empty search_path. It calls the existing aggregate health RPC and captures PostgreSQL database activity counters. No secrets, raw logs, user records, or object names are stored.
- Scheduler: Supabase Cron (`pg_cron`) records a snapshot every 15 minutes. Job history is retained for 7 days.
- Monitoring data retention: 30 days, removed by a daily database job.
- Status thresholds: degraded when exposed tables lack RLS, RLS-disabled public tables exist, or PostgreSQL connections reach at least 85% of max connections; otherwise healthy. Snapshot status is a database-derived signal, not an external availability probe.
- Dashboard includes 24-hour, 7-day, and 30-day windows, database-size/connection/storage charts, observed sample health, and degraded-state events.
- "Observed healthy samples" is explicitly not an external uptime SLA. The first chart sample appears after the first scheduled collection.
- Supabase Cron and its job history can be inspected in Supabase Dashboard → Integrations → Cron.
