-- Portfolio Blog foundation.
-- All blog tables are server-mediated: public pages use the server-only service role,
-- while dashboard mutations must pass DATACENTER RBAC checks before using that role.

create table if not exists public.blog_categories (
  id uuid primary key default gen_random_uuid(),
  website_id uuid not null references public.managed_websites(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  slug text not null check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and char_length(slug) <= 70),
  description text not null default '' check (char_length(description) <= 300),
  seo_title text check (seo_title is null or char_length(seo_title) <= 70),
  seo_description text check (seo_description is null or char_length(seo_description) <= 160),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (website_id, slug),
  unique (website_id, id)
);

create table if not exists public.blog_tags (
  id uuid primary key default gen_random_uuid(),
  website_id uuid not null references public.managed_websites(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  slug text not null check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and char_length(slug) <= 70),
  created_at timestamptz not null default now(),
  unique (website_id, slug),
  unique (website_id, id)
);

create table if not exists public.blog_articles (
  id uuid primary key default gen_random_uuid(),
  website_id uuid not null references public.managed_websites(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 180),
  slug text not null check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and char_length(slug) <= 70),
  excerpt text not null default '' check (char_length(excerpt) <= 320),
  content jsonb not null default '{"type":"doc","content":[]}'::jsonb
    check (jsonb_typeof(content) = 'object' and octet_length(content::text) <= 1048576),
  plain_text text not null default '',
  featured_image_url text,
  featured_image_alt text not null default '' check (char_length(featured_image_alt) <= 180),
  author_name text not null default 'Riki Iskandar' check (char_length(author_name) <= 100),
  author_url text,
  status text not null default 'draft'
    check (status in ('draft','published','scheduled','archived')),
  seo_title text check (seo_title is null or char_length(seo_title) <= 70),
  seo_description text check (seo_description is null or char_length(seo_description) <= 160),
  canonical_url text,
  reading_minutes integer not null default 1 check (reading_minutes between 1 and 120),
  published_at timestamptz,
  scheduled_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (website_id, slug),
  unique (website_id, id),
  check (canonical_url is null or canonical_url ~ '^https://'),
  check (featured_image_url is null or featured_image_url ~ '^https://'),
  check (author_url is null or author_url ~ '^https://'),
  check (status <> 'scheduled' or scheduled_at is not null)
);

create table if not exists public.blog_article_categories (
  website_id uuid not null references public.managed_websites(id) on delete cascade,
  article_id uuid not null,
  category_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (article_id, category_id),
  foreign key (website_id, article_id) references public.blog_articles(website_id, id) on delete cascade,
  foreign key (website_id, category_id) references public.blog_categories(website_id, id) on delete cascade
);

create table if not exists public.blog_article_tags (
  website_id uuid not null references public.managed_websites(id) on delete cascade,
  article_id uuid not null,
  tag_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (article_id, tag_id),
  foreign key (website_id, article_id) references public.blog_articles(website_id, id) on delete cascade,
  foreign key (website_id, tag_id) references public.blog_tags(website_id, id) on delete cascade
);

create table if not exists public.blog_slug_redirects (
  id uuid primary key default gen_random_uuid(),
  website_id uuid not null references public.managed_websites(id) on delete cascade,
  old_slug text not null check (old_slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and char_length(old_slug) <= 70),
  new_slug text not null check (new_slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and char_length(new_slug) <= 70),
  status_code smallint not null default 301 check (status_code = 301),
  created_at timestamptz not null default now(),
  unique (website_id, old_slug),
  check (old_slug <> new_slug)
);

create index if not exists blog_articles_published_idx
  on public.blog_articles (website_id, published_at desc)
  where status = 'published';
create index if not exists blog_articles_status_updated_idx
  on public.blog_articles (website_id, status, updated_at desc);
create index if not exists blog_articles_plain_text_search_idx
  on public.blog_articles using gin (to_tsvector('simple', coalesce(title,'') || ' ' || coalesce(excerpt,'') || ' ' || coalesce(plain_text,'')));
create index if not exists blog_article_categories_category_idx
  on public.blog_article_categories (website_id, category_id, article_id);
create index if not exists blog_article_tags_tag_idx
  on public.blog_article_tags (website_id, tag_id, article_id);

alter table public.blog_categories enable row level security;
alter table public.blog_tags enable row level security;
alter table public.blog_articles enable row level security;
alter table public.blog_article_categories enable row level security;
alter table public.blog_article_tags enable row level security;
alter table public.blog_slug_redirects enable row level security;

revoke all on public.blog_categories, public.blog_tags, public.blog_articles,
  public.blog_article_categories, public.blog_article_tags, public.blog_slug_redirects
  from anon, authenticated;
grant all on public.blog_categories, public.blog_tags, public.blog_articles,
  public.blog_article_categories, public.blog_article_tags, public.blog_slug_redirects
  to service_role;

insert into public.permissions (code, name, description, module, action)
values
  ('blog.read', 'Read Blog', 'View and manage blog content workspace.', 'blog', 'read'),
  ('blog.manage', 'Manage Blog', 'Create, edit, publish, and manage blog content.', 'blog', 'manage')
on conflict (code) do update
set name = excluded.name, description = excluded.description, module = excluded.module, action = excluded.action;

insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
cross join public.permissions p
where r.code in ('admin', 'super_admin')
  and p.code in ('blog.read', 'blog.manage')
on conflict (role_id, permission_id) do nothing;

-- Atomically rename a published article and preserve permanent redirects.
create or replace function public.rename_blog_article_slug(
  p_website_id uuid,
  p_article_id uuid,
  p_new_slug text
) returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  previous_slug text;
begin
  if p_new_slug !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' or char_length(p_new_slug) > 70 then
    raise exception 'invalid_slug';
  end if;

  select slug into previous_slug
  from public.blog_articles
  where id = p_article_id and website_id = p_website_id
  for update;

  if not found then
    raise exception 'article_not_found';
  end if;

  if previous_slug = p_new_slug then
    return;
  end if;

  update public.blog_articles
  set slug = p_new_slug, updated_at = now()
  where id = p_article_id and website_id = p_website_id;

  update public.blog_slug_redirects
  set new_slug = p_new_slug
  where website_id = p_website_id and new_slug = previous_slug and old_slug <> p_new_slug;

  insert into public.blog_slug_redirects (website_id, old_slug, new_slug, status_code)
  values (p_website_id, previous_slug, p_new_slug, 301)
  on conflict (website_id, old_slug) do update
    set new_slug = excluded.new_slug, status_code = 301;
end;
$$;

revoke all on function public.rename_blog_article_slug(uuid,uuid,text) from public, anon, authenticated;
grant execute on function public.rename_blog_article_slug(uuid,uuid,text) to service_role;
