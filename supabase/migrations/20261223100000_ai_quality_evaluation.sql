-- AI Quality & Evaluation: privacy-conscious generation telemetry and explicit user feedback.
-- Additive only; never stores prompts, completions, credentials, or provider payloads.

create table if not exists public.ai_generation_events (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique,
  owner_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid references public.ai_conversations(id) on delete set null,
  provider text not null check (provider in ('groq','google')),
  model text not null,
  status text not null check (status in ('success','failed')),
  latency_ms integer not null check (latency_ms >= 0),
  input_tokens integer check (input_tokens is null or input_tokens >= 0),
  output_tokens integer check (output_tokens is null or output_tokens >= 0),
  finish_reason text,
  error_code text,
  created_at timestamptz not null default now()
);

create index if not exists ai_generation_events_owner_created_idx
  on public.ai_generation_events (owner_id, created_at desc);
create index if not exists ai_generation_events_owner_provider_idx
  on public.ai_generation_events (owner_id, provider, created_at desc);

create table if not exists public.ai_response_feedback (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
  message_id uuid not null references public.ai_messages(id) on delete cascade,
  rating smallint not null check (rating in (-1, 1)),
  created_at timestamptz not null default now(),
  unique (owner_id, message_id)
);

create index if not exists ai_response_feedback_owner_created_idx
  on public.ai_response_feedback (owner_id, created_at desc);

alter table public.ai_generation_events enable row level security;
alter table public.ai_response_feedback enable row level security;

revoke all on public.ai_generation_events, public.ai_response_feedback from anon, authenticated;
grant all on public.ai_generation_events, public.ai_response_feedback to service_role;

comment on table public.ai_generation_events is
  'Privacy-conscious AI operational metrics. Never stores prompts or generated content.';
comment on table public.ai_response_feedback is
  'Explicit per-user feedback for assistant messages; rating only, no free-text payload.';
