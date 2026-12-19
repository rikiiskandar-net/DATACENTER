-- Documents Workspace: owner-scoped document storage, folders, and version snapshots.
create table if not exists public.document_folders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 80),
  color text check (color is null or color in ('blue', 'green', 'yellow', 'red', 'purple', 'gray')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint document_folders_owner_id_unique unique (owner_id, id),
  constraint document_folders_owner_name_unique unique (owner_id, name)
);

create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  folder_id uuid,
  title text not null default 'Untitled document'
    check (length(btrim(title)) between 1 and 180),
  content jsonb not null default '{"type":"doc","content":[{"type":"paragraph"}]}'::jsonb
    check (
      jsonb_typeof(content) = 'object'
      and content ->> 'type' = 'doc'
      and pg_column_size(content) <= 1048576
    ),
  plain_text text not null default '' check (length(plain_text) <= 100000),
  icon text,
  is_favorite boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint documents_owner_id_unique unique (owner_id, id),
  constraint documents_folder_owner_fk
    foreign key (owner_id, folder_id)
    references public.document_folders (owner_id, id)
    on delete set null (folder_id)
);

create table if not exists public.document_versions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  document_id uuid not null,
  title text not null check (length(btrim(title)) between 1 and 180),
  content jsonb not null
    check (
      jsonb_typeof(content) = 'object'
      and content ->> 'type' = 'doc'
      and pg_column_size(content) <= 1048576
    ),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint document_versions_document_owner_fk
    foreign key (owner_id, document_id)
    references public.documents (owner_id, id)
    on delete cascade
);

create index if not exists documents_owner_updated_idx
  on public.documents (owner_id, updated_at desc)
  where deleted_at is null;
create index if not exists documents_owner_favorites_idx
  on public.documents (owner_id, updated_at desc)
  where is_favorite = true and deleted_at is null;
create index if not exists documents_owner_folder_idx
  on public.documents (owner_id, folder_id, updated_at desc)
  where deleted_at is null;
create index if not exists documents_search_idx
  on public.documents using gin (to_tsvector('simple', title || ' ' || plain_text))
  where deleted_at is null;
create index if not exists document_folders_owner_created_idx
  on public.document_folders (owner_id, created_at asc);
create index if not exists document_versions_owner_document_created_idx
  on public.document_versions (owner_id, document_id, created_at desc);

alter table public.document_folders enable row level security;
alter table public.documents enable row level security;
alter table public.document_versions enable row level security;

revoke all on table public.document_folders from anon, authenticated;
revoke all on table public.documents from anon, authenticated;
revoke all on table public.document_versions from anon, authenticated;
grant select, insert, update, delete on table public.document_folders to service_role;
grant select, insert, update, delete on table public.documents to service_role;
grant select, insert, update, delete on table public.document_versions to service_role;
revoke truncate, references, trigger on table public.document_folders from service_role;
revoke truncate, references, trigger on table public.documents from service_role;
revoke truncate, references, trigger on table public.document_versions from service_role;

comment on table public.documents is
  'Owner-scoped personal documents. Canonical editor content is validated Tiptap JSON; plain_text is server-derived for search and previews.';
comment on table public.document_folders is
  'Owner-scoped folders for Documents Workspace.';
comment on table public.document_versions is
  'Owner-scoped document snapshots used for version history and restore.';

insert into public.permissions (code, name, description, module, action)
values
  ('documents.read', 'Read Documents', 'View and search the current user''s documents and folders.', 'documents', 'read'),
  ('documents.manage', 'Manage Documents', 'Create, edit, organize, restore, and delete the current user''s documents.', 'documents', 'manage')
on conflict (code) do update
set name = excluded.name,
    description = excluded.description,
    module = excluded.module,
    action = excluded.action;

insert into public.role_permissions (role_id, permission_id)
select roles.id, permissions.id
from public.roles
cross join public.permissions
where roles.code in ('admin', 'super_admin')
  and permissions.code in ('documents.read', 'documents.manage')
on conflict do nothing;
