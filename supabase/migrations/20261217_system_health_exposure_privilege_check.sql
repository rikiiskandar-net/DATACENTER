create or replace function public.get_system_health_metrics()
returns jsonb
language sql
volatile
security definer
set search_path = ''
as $function$
  select jsonb_build_object(
    'checked_at', pg_catalog.now(),
    'database', jsonb_build_object(
      'name', pg_catalog.current_database(),
      'version', pg_catalog.current_setting('server_version'),
      'size_bytes', pg_catalog.pg_database_size(pg_catalog.current_database()),
      'connections', (
        select count(*)::integer from pg_catalog.pg_stat_activity
        where datname = pg_catalog.current_database()
      ),
      'active_connections', (
        select count(*)::integer from pg_catalog.pg_stat_activity
        where datname = pg_catalog.current_database() and state = 'active'
      ),
      'max_connections', (
        select setting::integer from pg_catalog.pg_settings where name = 'max_connections'
      ),
      'public_table_count', (
        select count(*)::integer from pg_catalog.pg_class c
        join pg_catalog.pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public' and c.relkind in ('r', 'p')
      ),
      'rls_enabled_tables', (
        select count(*)::integer from pg_catalog.pg_class c
        join pg_catalog.pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public' and c.relkind in ('r', 'p') and c.relrowsecurity
      ),
      'rls_disabled_tables', (
        select count(*)::integer from pg_catalog.pg_class c
        join pg_catalog.pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity
      ),
      'exposed_tables_without_rls', (
        select count(*)::integer
        from pg_catalog.pg_class c
        join pg_catalog.pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public'
          and c.relkind in ('r', 'p')
          and not c.relrowsecurity
          and (
            pg_catalog.has_table_privilege('anon', c.oid, 'SELECT')
            or pg_catalog.has_table_privilege('anon', c.oid, 'INSERT')
            or pg_catalog.has_table_privilege('anon', c.oid, 'UPDATE')
            or pg_catalog.has_table_privilege('anon', c.oid, 'DELETE')
            or pg_catalog.has_table_privilege('authenticated', c.oid, 'SELECT')
            or pg_catalog.has_table_privilege('authenticated', c.oid, 'INSERT')
            or pg_catalog.has_table_privilege('authenticated', c.oid, 'UPDATE')
            or pg_catalog.has_table_privilege('authenticated', c.oid, 'DELETE')
          )
      )
    ),
    'storage', jsonb_build_object(
      'bucket_count', (select count(*)::integer from storage.buckets),
      'object_count', (select count(*)::bigint from storage.objects),
      'used_bytes', (
        select coalesce(sum((metadata->>'size')::bigint), 0)::bigint
        from storage.objects where metadata->>'size' ~ '^[0-9]+$'
      )
    )
  );
$function$;

revoke all on function public.get_system_health_metrics() from public, anon, authenticated;
grant execute on function public.get_system_health_metrics() to service_role;
