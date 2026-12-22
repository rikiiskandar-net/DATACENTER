-- Persistent per-user read cursor for the audit-backed activity notification center.
create table if not exists public.user_notification_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  last_seen_at timestamptz,
  updated_at timestamptz not null default now()
);

comment on table public.user_notification_state is
  'Per-user read cursor for the dashboard activity notification center.';

alter table public.user_notification_state enable row level security;
revoke all on table public.user_notification_state from anon, authenticated;
grant all on table public.user_notification_state to service_role;
