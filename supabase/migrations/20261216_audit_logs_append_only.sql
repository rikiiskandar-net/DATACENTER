-- Audit log mutation guard. Keep in sync with migration 20261216_audit_logs_append_only.
create or replace function app_private.prevent_audit_log_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'audit_logs is append-only; UPDATE and DELETE are not permitted';
end;
$$;

revoke all on function app_private.prevent_audit_log_mutation() from public, anon, authenticated;

drop trigger if exists audit_logs_prevent_mutation on public.audit_logs;
create trigger audit_logs_prevent_mutation
before update or delete on public.audit_logs
for each row execute function app_private.prevent_audit_log_mutation();

revoke all on table public.audit_logs from anon, authenticated;


-- Do not allow service_role to bypass the append-only trigger with TRUNCATE.
revoke update, delete, truncate on table public.audit_logs from service_role;
