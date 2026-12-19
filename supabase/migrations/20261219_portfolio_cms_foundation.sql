-- Portfolio CMS foundation: one managed website registry and website-scoped content.
create table if not exists public.managed_websites (
  id uuid primary key default gen_random_uuid(),
  site_key text not null unique check (site_key ~ '^[a-z0-9]+([_-][a-z0-9]+)*$'),
  name text not null check (length(btrim(name)) between 1 and 120),
  primary_domain text not null check (primary_domain ~ '^[a-z0-9.-]+$'),
  site_type text not null default 'portfolio' check (site_type in ('portfolio','business','documentation','other')),
  status text not null default 'active' check (status in ('active','maintenance','archived')),
  settings jsonb not null default '{}'::jsonb check (jsonb_typeof(settings) = 'object'),
  created_by uuid references public.user_profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.website_content (
  id uuid primary key default gen_random_uuid(),
  website_id uuid not null references public.managed_websites(id) on delete cascade,
  content_type text not null check (content_type in ('profile','project','gallery','journal','development_log')),
  title text not null check (length(btrim(title)) between 1 and 180),
  slug text not null check (slug ~ '^[a-z0-9]+([_-][a-z0-9]+)*$'),
  excerpt text not null default '' check (length(excerpt) <= 500),
  body jsonb not null default '{}'::jsonb check (jsonb_typeof(body) = 'object' and pg_column_size(body) <= 1048576),
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object' and pg_column_size(metadata) <= 262144),
  status text not null default 'draft' check (status in ('draft','published','scheduled','archived','trash')),
  sort_order integer not null default 0,
  published_at timestamptz,
  scheduled_at timestamptz,
  created_by uuid references public.user_profiles(id) on delete set null,
  updated_by uuid references public.user_profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint website_content_website_slug_unique unique (website_id, slug)
);

create index if not exists website_content_site_type_status_idx
  on public.website_content (website_id, content_type, status, sort_order, updated_at desc);
create index if not exists website_content_site_published_idx
  on public.website_content (website_id, published_at desc)
  where status = 'published';

alter table public.managed_websites enable row level security;
alter table public.website_content enable row level security;

revoke all on table public.managed_websites from anon, authenticated;
revoke all on table public.website_content from anon, authenticated;
grant select, insert, update, delete on table public.managed_websites to service_role;
grant select, insert, update, delete on table public.website_content to service_role;
revoke truncate, references, trigger on table public.managed_websites from service_role;
revoke truncate, references, trigger on table public.website_content from service_role;

comment on table public.managed_websites is
  'Registry of websites managed by DATACENTER. Each website owns an isolated content namespace.';
comment on table public.website_content is
  'Website-scoped CMS content. Public rendering must expose published rows only through an explicit server-side publishing layer.';

insert into public.managed_websites (site_key, name, primary_domain, site_type, status)
values ('personal-portfolio', 'Personal Portfolio', 'rikiiskandar.my.id', 'portfolio', 'active')
on conflict (site_key) do update
set name = excluded.name,
    primary_domain = excluded.primary_domain,
    site_type = excluded.site_type,
    status = excluded.status,
    updated_at = now();

insert into public.permissions (code, name, description, module, action)
values
  ('portfolio.read', 'Read Portfolio CMS', 'View the managed Personal Portfolio workspace and content status.', 'portfolio', 'read'),
  ('portfolio.manage', 'Manage Portfolio CMS', 'Create, edit, organize, and publish Personal Portfolio content.', 'portfolio', 'manage')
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
  and permissions.code in ('portfolio.read', 'portfolio.manage')
on conflict do nothing;
