-- DATACENTER AI Workspace foundation.
-- First release is read-only chat; no AI tool can mutate application data yet.

create table if not exists public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'Percakapan baru',
  provider text not null default 'google' check (provider in ('google')),
  model text not null default 'gemini-3.8-flash',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  constraint ai_conversations_title_length check (char_length(btrim(title)) between 1 and 120)
);

create table if not exists public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  created_at timestamptz not null default now(),
  constraint ai_messages_content_length check (char_length(content) between 1 and 20000)
);

create index if not exists ai_conversations_owner_last_message_idx
  on public.ai_conversations (owner_id, last_message_at desc);

create index if not exists ai_messages_conversation_created_idx
  on public.ai_messages (conversation_id, created_at asc);

create index if not exists ai_messages_owner_created_idx
  on public.ai_messages (owner_id, created_at desc);

alter table public.ai_conversations enable row level security;
alter table public.ai_messages enable row level security;

grant select, insert, update, delete on public.ai_conversations to authenticated;
grant select, insert on public.ai_messages to authenticated;
grant all on public.ai_conversations, public.ai_messages to service_role;

drop policy if exists "Users can read their AI conversations" on public.ai_conversations;
create policy "Users can read their AI conversations"
  on public.ai_conversations for select to authenticated
  using (owner_id = (select auth.uid()));

drop policy if exists "Users can create their AI conversations" on public.ai_conversations;
create policy "Users can create their AI conversations"
  on public.ai_conversations for insert to authenticated
  with check (owner_id = (select auth.uid()));

drop policy if exists "Users can update their AI conversations" on public.ai_conversations;
create policy "Users can update their AI conversations"
  on public.ai_conversations for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

drop policy if exists "Users can delete their AI conversations" on public.ai_conversations;
create policy "Users can delete their AI conversations"
  on public.ai_conversations for delete to authenticated
  using (owner_id = (select auth.uid()));

drop policy if exists "Users can read their AI messages" on public.ai_messages;
create policy "Users can read their AI messages"
  on public.ai_messages for select to authenticated
  using (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.ai_conversations c
      where c.id = ai_messages.conversation_id
        and c.owner_id = (select auth.uid())
    )
  );

drop policy if exists "Users can add messages to their AI conversations" on public.ai_messages;
create policy "Users can add messages to their AI conversations"
  on public.ai_messages for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and role = 'user'
    and exists (
      select 1 from public.ai_conversations c
      where c.id = ai_messages.conversation_id
        and c.owner_id = (select auth.uid())
    )
  );

insert into public.permissions (code, name, description, module, action)
values (
  'ai.use',
  'Use DATACENTER AI',
  'Access the AI Workspace and use the configured AI provider.',
  'ai',
  'execute'
)
on conflict (code) do update
set name = excluded.name,
    description = excluded.description,
    module = excluded.module,
    action = excluded.action;

-- AI is restricted to Super Admin in the first release.
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
cross join public.permissions p
where r.code = 'super_admin'
  and p.code = 'ai.use'
on conflict (role_id, permission_id) do nothing;
