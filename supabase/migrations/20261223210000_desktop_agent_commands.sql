-- Typed, device-bound remote commands for the Ubuntu Desktop Agent.
-- Only read-only workspace operations are supported in this stage.

create unique index if not exists desktop_agent_devices_id_owner_unique
  on public.desktop_agent_devices (id, owner_id);

create table if not exists public.desktop_agent_commands (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  device_id uuid not null,
  action text not null check (
    action in (
      'workspace.list',
      'workspace.tree',
      'workspace.read',
      'workspace.search'
    )
  ),
  payload jsonb not null default '{}'::jsonb
    check (jsonb_typeof(payload) = 'object' and octet_length(payload::text) <= 2048),
  status text not null default 'queued' check (
    status in ('queued', 'claimed', 'succeeded', 'failed', 'expired', 'cancelled')
  ),
  attempts smallint not null default 0 check (attempts between 0 and 3),
  claim_token_hash text check (
    claim_token_hash is null or claim_token_hash ~ '^[0-9a-f]{64}$'
  ),
  result jsonb check (
    result is null or (
      jsonb_typeof(result) = 'object'
      and octet_length(result::text) <= 131072
    )
  ),
  error_code text check (
    error_code is null or error_code ~ '^[a-z0-9_]{1,80}$'
  ),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null check (
    expires_at > created_at
    and expires_at <= created_at + interval '2 minutes'
  ),
  claimed_at timestamptz,
  completed_at timestamptz,
  constraint desktop_agent_commands_device_owner_fkey
    foreign key (device_id, owner_id)
    references public.desktop_agent_devices(id, owner_id)
    on delete cascade
);

create index if not exists desktop_agent_commands_device_queue_idx
  on public.desktop_agent_commands (device_id, status, created_at);

create index if not exists desktop_agent_commands_expiry_idx
  on public.desktop_agent_commands (expires_at)
  where status in ('queued', 'claimed');

alter table public.desktop_agent_commands enable row level security;

revoke all on public.desktop_agent_commands from public, anon, authenticated;
grant all on public.desktop_agent_commands to service_role;

-- Atomically claim one command for a device. SKIP LOCKED prevents two polls
-- from delivering the same queued command concurrently. A stale claim can be
-- reclaimed after 30 seconds, up to three attempts, until the command expires.
create or replace function public.claim_desktop_agent_command(p_device_id uuid)
returns table(command_id uuid, action text, payload jsonb)
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
begin
  return query
  with candidate as (
    select command_row.id
      from public.desktop_agent_commands as command_row
     where command_row.device_id = p_device_id
       and exists (
         select 1
           from public.desktop_agent_devices as device
          where device.id = command_row.device_id
            and device.owner_id = command_row.owner_id
            and device.status = 'active'
       )
       and command_row.expires_at > now()
       and command_row.attempts < 3
       and (
         command_row.status = 'queued'
         or (
           command_row.status = 'claimed'
           and command_row.claimed_at < now() - interval '30 seconds'
         )
       )
     order by command_row.created_at asc
     for update skip locked
     limit 1
  ),
  claimed as (
    update public.desktop_agent_commands as command_row
       set status = 'claimed',
           attempts = command_row.attempts + 1,
           claimed_at = now(),
           claim_token_hash = null
      from candidate
     where command_row.id = candidate.id
    returning command_row.id, command_row.action, command_row.payload
  )
  select claimed.id, claimed.action, claimed.payload
    from claimed;
end;
$$;

revoke all on function public.claim_desktop_agent_command(uuid)
  from public, anon, authenticated;
grant execute on function public.claim_desktop_agent_command(uuid)
  to service_role;

comment on table public.desktop_agent_commands is
  'Short-lived typed read-only workspace commands bound to a paired device and owner. Service-role only.';
comment on function public.claim_desktop_agent_command(uuid) is
  'Atomically claims one queued workspace read command for an authenticated active device.';
