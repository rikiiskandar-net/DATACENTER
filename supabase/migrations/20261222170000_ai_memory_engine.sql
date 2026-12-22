-- DATACENTER AI Memory Engine: owner-scoped long-term memories with auditable provenance.
create table if not exists public.ai_memories (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  category text not null check (category in ('profile','preference','fact','project','decision','procedure')),
  memory_key text not null check (char_length(btrim(memory_key)) between 2 and 100),
  normalized_key text not null check (normalized_key ~ '^[a-z0-9][a-z0-9._-]{1,119}$'),
  content text not null check (char_length(btrim(content)) between 3 and 1200),
  confidence numeric(4,3) not null default 0.800 check (confidence between 0 and 1),
  importance smallint not null default 3 check (importance between 1 and 5),
  status text not null default 'active' check (status in ('active','archived')),
  source_conversation_id uuid references public.ai_conversations(id) on delete set null,
  source_message_id uuid references public.ai_messages(id) on delete set null,
  source_type text not null default 'conversation' check (source_type in ('conversation','user_explicit','admin_edit')),
  last_used_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, normalized_key)
);

create index if not exists ai_memories_owner_status_updated_idx
  on public.ai_memories (owner_id, status, updated_at desc);
create index if not exists ai_memories_owner_category_idx
  on public.ai_memories (owner_id, category, status);

alter table public.ai_memories
  add column if not exists search_vector tsvector
  generated always as (
    to_tsvector('simple'::regconfig, coalesce(category,'') || ' ' ||
      coalesce(memory_key,'') || ' ' || coalesce(content,''))
  ) stored;
create index if not exists ai_memories_search_vector_idx
  on public.ai_memories using gin (search_vector);

create table if not exists public.ai_memory_settings (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  auto_capture_enabled boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.ai_memories enable row level security;
alter table public.ai_memory_settings enable row level security;

revoke all on public.ai_memories, public.ai_memory_settings from anon;
grant select, insert, update, delete on public.ai_memories to authenticated;
grant select, insert, update on public.ai_memory_settings to authenticated;
grant all on public.ai_memories, public.ai_memory_settings to service_role;

drop policy if exists "Users manage their own AI memories" on public.ai_memories;
create policy "Users manage their own AI memories"
  on public.ai_memories for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

drop policy if exists "Users manage their own AI memory settings" on public.ai_memory_settings;
create policy "Users manage their own AI memory settings"
  on public.ai_memory_settings for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create or replace function public.search_ai_memories(target_owner_id uuid, search_query text, result_limit integer default 8)
returns table (
  id uuid,
  category text,
  memory_key text,
  content text,
  confidence numeric,
  importance smallint,
  rank real
)
language sql
stable
security invoker
set search_path = public, pg_temp
as $$
  select m.id, m.category, m.memory_key, m.content, m.confidence, m.importance,
    ts_rank_cd(m.search_vector, plainto_tsquery('simple'::regconfig, left(coalesce(search_query,''), 500))) as rank
  from public.ai_memories m
  where m.owner_id = target_owner_id
    and m.status = 'active'
    and length(btrim(coalesce(search_query,''))) > 0
    and m.search_vector @@ plainto_tsquery('simple'::regconfig, left(search_query, 500))
  order by rank desc, m.importance desc, m.updated_at desc
  limit greatest(1, least(coalesce(result_limit, 8), 12));
$$;

revoke all on function public.search_ai_memories(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.search_ai_memories(uuid, text, integer) to service_role;

comment on table public.ai_memories is 'Long-term, user-owned AI memories. Each row records provenance and confidence; secrets must never be stored.';
comment on table public.ai_memory_settings is 'Per-user controls for automatic AI memory capture.';
