create extension if not exists pg_cron with schema pg_catalog;

grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;

create table if not exists public.monitoring_snapshots (
  id bigint generated always as identity primary key,
  captured_at timestamptz not null default pg_catalog.now(),
  status text not null check (status in ('healthy', 'degraded', 'unavailable')),
  metrics jsonb not null,
  constraint monitoring_snapshots_metrics_object check (pg_catalog.jsonb_typeof(metrics) = 'object')
);

create index if not exists monitoring_snapshots_captured_at_idx
  on public.monitoring_snapshots (captured_at desc);

alter table public.monitoring_snapshots enable row level security;
revoke all on table public.monitoring_snapshots from public, anon, authenticated, service_role;
grant select on table public.monitoring_snapshots to service_role;

comment on table public.monitoring_snapshots is
  'Append-oriented, server-only time series of DATACENTER operational health. Old rows are removed by the scheduled retention job.';

create or replace function app_private.capture_monitoring_snapshot()
returns bigint
language plpgsql
security definer
set search_path = ''
as $function$
declare
  snapshot_metrics jsonb;
  snapshot_status text;
  snapshot_id bigint;
  db_health jsonb;
  connection_count numeric;
  connection_limit numeric;
  exposed_count numeric;
  rls_disabled_count numeric;
begin
  db_health := public.get_system_health_metrics();

  snapshot_metrics := pg_catalog.jsonb_build_object(
    'health', db_health,
    'database_activity', (
      select pg_catalog.jsonb_build_object(
        'transactions_committed', xact_commit,
        'transactions_rolled_back', xact_rollback,
        'blocks_read', blks_read,
        'blocks_hit', blks_hit,
        'deadlocks', deadlocks,
        'temporary_bytes', temp_bytes,
        'stats_reset', stats_reset
      )
      from pg_catalog.pg_stat_database
      where datname = pg_catalog.current_database()
    )
  );

  connection_count := nullif(db_health #>> '{database,connections}', '')::numeric;
  connection_limit := nullif(db_health #>> '{database,max_connections}', '')::numeric;
  exposed_count := nullif(db_health #>> '{database,exposed_tables_without_rls}', '')::numeric;
  rls_disabled_count := nullif(db_health #>> '{database,rls_disabled_tables}', '')::numeric;

  snapshot_status := case
    when db_health is null then 'unavailable'
    when coalesce(exposed_count, 0) > 0 or coalesce(rls_disabled_count, 0) > 0 then 'degraded'
    when connection_limit > 0 and connection_count / connection_limit >= 0.85 then 'degraded'
    else 'healthy'
  end;

  insert into public.monitoring_snapshots (status, metrics)
  values (snapshot_status, snapshot_metrics)
  returning id into snapshot_id;

  return snapshot_id;
end;
$function$;

revoke all on function app_private.capture_monitoring_snapshot() from public, anon, authenticated, service_role;

select cron.schedule(
  'datacenter-monitoring-snapshot',
  '*/15 * * * *',
  'select app_private.capture_monitoring_snapshot();'
);

select cron.schedule(
  'datacenter-monitoring-retention',
  '0 2 * * *',
  $$delete from public.monitoring_snapshots where captured_at < now() - interval '30 days'$$
);

select cron.schedule(
  'datacenter-cron-history-retention',
  '30 2 * * 0',
  $$delete from cron.job_run_details where end_time < now() - interval '7 days'$$
);
