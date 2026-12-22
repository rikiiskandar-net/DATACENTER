-- AI Workspace 2.0: semantic memory and private knowledge base.
-- Additive only: existing conversations, messages, and memories remain intact.

create extension if not exists vector with schema extensions;
grant usage on schema extensions to service_role;

alter table public.ai_memories
  add column if not exists embedding extensions.halfvec(3072),
  add column if not exists embedding_model text;

create index if not exists ai_memories_embedding_hnsw_idx
  on public.ai_memories using hnsw (embedding extensions.halfvec_cosine_ops)
  where embedding is not null;

create or replace function public.search_ai_memories_semantic(
  target_owner_id uuid,
  query_embedding extensions.halfvec(3072),
  result_limit integer default 8
)
returns table (
  id uuid,
  category text,
  memory_key text,
  content text,
  confidence numeric,
  importance smallint,
  similarity double precision
)
language sql
stable
security invoker
set search_path = public, extensions, pg_temp
as $$
  select m.id, m.category, m.memory_key, m.content, m.confidence, m.importance,
    1 - (m.embedding <=> query_embedding) as similarity
  from public.ai_memories m
  where m.owner_id = target_owner_id
    and m.status = 'active'
    and m.embedding is not null
  order by m.embedding <=> query_embedding
  limit greatest(1, least(coalesce(result_limit, 8), 12));
$$;

revoke all on function public.search_ai_memories_semantic(uuid, extensions.halfvec, integer)
  from public, anon, authenticated;
grant execute on function public.search_ai_memories_semantic(uuid, extensions.halfvec, integer)
  to service_role;

create table if not exists public.ai_knowledge_sources (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 160),
  file_name text not null check (char_length(btrim(file_name)) between 1 and 255),
  mime_type text not null check (mime_type in ('application/pdf','text/plain','text/markdown')),
  storage_path text not null unique,
  file_size bigint not null check (file_size between 1 and 20971520),
  status text not null default 'uploaded'
    check (status in ('uploaded','processing','ready','failed')),
  error_code text,
  total_chunks integer not null default 0 check (total_chunks >= 0),
  total_pages integer check (total_pages is null or total_pages >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ai_knowledge_sources_owner_created_idx
  on public.ai_knowledge_sources (owner_id, created_at desc);

create table if not exists public.ai_knowledge_chunks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  source_id uuid not null references public.ai_knowledge_sources(id) on delete cascade,
  chunk_index integer not null check (chunk_index >= 0),
  content text not null check (char_length(btrim(content)) between 20 and 12000),
  embedding extensions.halfvec(3072),
  embedding_model text not null default 'gemini-embedding-001',
  search_vector tsvector generated always as
    (to_tsvector('simple'::regconfig, coalesce(content, ''))) stored,
  created_at timestamptz not null default now(),
  unique (source_id, chunk_index)
);

create index if not exists ai_knowledge_chunks_owner_source_idx
  on public.ai_knowledge_chunks (owner_id, source_id);
create index if not exists ai_knowledge_chunks_search_vector_idx
  on public.ai_knowledge_chunks using gin (search_vector);
create index if not exists ai_knowledge_chunks_embedding_hnsw_idx
  on public.ai_knowledge_chunks using hnsw (embedding extensions.halfvec_cosine_ops)
  where embedding is not null;

alter table public.ai_knowledge_sources enable row level security;
alter table public.ai_knowledge_chunks enable row level security;

revoke all on public.ai_knowledge_sources, public.ai_knowledge_chunks from anon;
grant select, insert, update, delete on public.ai_knowledge_sources to authenticated;
grant select on public.ai_knowledge_chunks to authenticated;
grant all on public.ai_knowledge_sources, public.ai_knowledge_chunks to service_role;

drop policy if exists "Users manage their own AI knowledge sources" on public.ai_knowledge_sources;
create policy "Users manage their own AI knowledge sources"
  on public.ai_knowledge_sources for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

drop policy if exists "Users read their own AI knowledge chunks" on public.ai_knowledge_chunks;
create policy "Users read their own AI knowledge chunks"
  on public.ai_knowledge_chunks for select to authenticated
  using (owner_id = (select auth.uid()));

create or replace function public.search_ai_knowledge_chunks(
  target_owner_id uuid,
  query_embedding extensions.halfvec(3072),
  result_limit integer default 8
)
returns table (
  chunk_id uuid,
  source_id uuid,
  title text,
  file_name text,
  content text,
  similarity double precision
)
language sql
stable
security invoker
set search_path = public, extensions, pg_temp
as $$
  select c.id, c.source_id, s.title, s.file_name, c.content,
    1 - (c.embedding <=> query_embedding) as similarity
  from public.ai_knowledge_chunks c
  join public.ai_knowledge_sources s
    on s.id = c.source_id and s.owner_id = c.owner_id
  where c.owner_id = target_owner_id
    and s.status = 'ready'
    and c.embedding is not null
  order by c.embedding <=> query_embedding
  limit greatest(1, least(coalesce(result_limit, 8), 12));
$$;

revoke all on function public.search_ai_knowledge_chunks(uuid, extensions.halfvec, integer)
  from public, anon, authenticated;
grant execute on function public.search_ai_knowledge_chunks(uuid, extensions.halfvec, integer)
  to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'ai-knowledge',
  'ai-knowledge',
  false,
  20971520,
  array['application/pdf','text/plain','text/markdown']
)
on conflict (id) do update
set public = false,
    file_size_limit = 20971520,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "AI knowledge owner upload" on storage.objects;
create policy "AI knowledge owner upload"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'ai-knowledge'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "AI knowledge owner read" on storage.objects;
create policy "AI knowledge owner read"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'ai-knowledge'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "AI knowledge owner delete" on storage.objects;
create policy "AI knowledge owner delete"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'ai-knowledge'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

comment on table public.ai_knowledge_sources is
  'Private, owner-scoped documents indexed for DATACENTER AI retrieval.';
comment on table public.ai_knowledge_chunks is
  'Owner-scoped text chunks and Gemini embeddings for DATACENTER AI knowledge retrieval.';


create table if not exists public.ai_workspace_settings (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  default_provider text not null default 'groq' check (default_provider in ('groq','google')),
  default_model text not null default 'openai/gpt-oss-120b',
  temperature numeric(3,2) not null default 0.40 check (temperature >= 0 and temperature <= 1),
  max_output_tokens integer not null default 1200 check (max_output_tokens between 256 and 4096),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.ai_workspace_settings enable row level security;
revoke all on public.ai_workspace_settings from anon;
grant select, insert, update on public.ai_workspace_settings to authenticated;
grant all on public.ai_workspace_settings to service_role;

drop policy if exists "Users manage their own AI workspace settings" on public.ai_workspace_settings;
create policy "Users manage their own AI workspace settings"
  on public.ai_workspace_settings for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

comment on table public.ai_workspace_settings is
  'Per-admin AI provider defaults and generation preferences.';
