-- DATACENTER Desktop Agent: secure device pairing and heartbeat only.
-- This foundation intentionally grants no filesystem or terminal execution capability.

create table if not exists public.desktop_agent_devices (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  device_name text not null check (char_length(device_name) between 1 and 120),
  platform text not null check (platform in ('linux', 'windows', 'darwin')),
  architecture text not null check (architecture in ('amd64', 'arm64', '386', 'arm')),
  agent_version text not null check (char_length(agent_version) between 1 and 32),
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  status text not null default 'active' check (status in ('active', 'revoked')),
  last_seen_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists desktop_agent_devices_owner_created_idx
  on public.desktop_agent_devices (owner_id, created_at desc);
create index if not exists desktop_agent_devices_owner_status_idx
  on public.desktop_agent_devices (owner_id, status);

create table if not exists public.desktop_agent_pairing_codes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  code_hash text not null unique check (code_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz not null,
  used_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists desktop_agent_pairing_codes_owner_created_idx
  on public.desktop_agent_pairing_codes (owner_id, created_at desc);

alter table public.desktop_agent_devices enable row level security;
alter table public.desktop_agent_pairing_codes enable row level security;

-- Device credentials and pairing records are accessible only through trusted server routes.
revoke all on public.desktop_agent_devices, public.desktop_agent_pairing_codes
  from public, anon, authenticated;
grant all on public.desktop_agent_devices, public.desktop_agent_pairing_codes
  to service_role;

-- Atomic one-time pairing-code consumption. SECURITY INVOKER is deliberate:
-- only service_role receives EXECUTE, and its privileges are used for the update.
create or replace function public.consume_desktop_agent_pairing_code(p_code_hash text)
returns table(owner_id uuid)
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
declare
  consumed_owner_id uuid;
begin
  update public.desktop_agent_pairing_codes
     set used_at = now()
   where code_hash = p_code_hash
     and used_at is null
     and revoked_at is null
     and expires_at > now()
  returning desktop_agent_pairing_codes.owner_id into consumed_owner_id;

  if consumed_owner_id is not null then
    return query select consumed_owner_id;
  end if;
end;
$$;

revoke all on function public.consume_desktop_agent_pairing_code(text)
  from public, anon, authenticated;
grant execute on function public.consume_desktop_agent_pairing_code(text)
  to service_role;

comment on table public.desktop_agent_devices is
  'Paired local desktop agents. Only token hashes are stored; access is server-mediated.';
comment on table public.desktop_agent_pairing_codes is
  'Short-lived, single-use hashed pairing codes for DATACENTER Desktop Agent enrollment.';
