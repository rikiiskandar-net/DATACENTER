-- Short-lived proposals for human-confirmed AI Action Center operations.
create table if not exists public.ai_action_proposals (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  action_type text not null check (action_type in ('create_project', 'create_document')),
  payload jsonb not null,
  status text not null default 'pending' check (status in ('pending', 'executing', 'executed', 'failed', 'expired', 'rejected')),
  result jsonb,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  executed_at timestamptz
);
create index if not exists ai_action_proposals_owner_status_expiry_idx
  on public.ai_action_proposals (owner_id, status, expires_at desc);
alter table public.ai_action_proposals enable row level security;
revoke all on table public.ai_action_proposals from anon, authenticated;
grant all on table public.ai_action_proposals to service_role;
