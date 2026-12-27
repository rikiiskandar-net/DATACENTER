-- Reconstructed source for the already-applied Production migration:
-- 20261226124813_blog_v2_platform
-- Reconciled from the live PostgreSQL catalog. Do not replay on Production.

alter table public.blog_articles
  add column if not exists series_id uuid,
  add column if not exists series_position integer,
  add column if not exists featured boolean not null default false,
  add column if not exists allow_comments boolean not null default true;

create table if not exists public.blog_series (
  id uuid primary key default gen_random_uuid(),
  website_id uuid not null references public.managed_websites(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  slug text not null check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and char_length(slug) <= 70),
  description text not null default '' check (char_length(description) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (website_id, id),
  unique (website_id, slug)
);

create table if not exists public.blog_article_revisions (
  id uuid primary key default gen_random_uuid(),
  website_id uuid not null references public.managed_websites(id) on delete cascade,
  article_id uuid not null,
  title text not null,
  excerpt text not null default '',
  content jsonb not null check (
    jsonb_typeof(content) = 'object' and octet_length(content::text) <= 1048576
  ),
  reason text not null default 'autosave'
    check (reason in ('autosave', 'manual', 'publish', 'restore')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (website_id, article_id)
    references public.blog_articles(website_id, id) on delete cascade
);

create table if not exists public.blog_comments (
  id uuid primary key default gen_random_uuid(),
  website_id uuid not null references public.managed_websites(id) on delete cascade,
  article_id uuid not null,
  parent_id uuid references public.blog_comments(id) on delete cascade,
  author_name text not null check (char_length(btrim(author_name)) between 2 and 60),
  author_email text not null
    check (char_length(author_email) <= 254 and author_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  body text not null check (char_length(btrim(body)) between 2 and 2000),
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'spam', 'rejected')),
  is_author_reply boolean not null default false,
  ip_hash text,
  created_at timestamptz not null default now(),
  moderated_at timestamptz,
  moderated_by uuid references auth.users(id) on delete set null,
  foreign key (website_id, article_id)
    references public.blog_articles(website_id, id) on delete cascade
);

create table if not exists public.blog_subscribers (
  id uuid primary key default gen_random_uuid(),
  website_id uuid not null references public.managed_websites(id) on delete cascade,
  email text not null
    check (char_length(email) <= 254 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  status text not null default 'subscribed'
    check (status in ('subscribed', 'unsubscribed')),
  source text not null default 'blog' check (char_length(source) <= 40),
  ip_hash text,
  created_at timestamptz not null default now(),
  unsubscribed_at timestamptz
);

create table if not exists public.blog_article_daily_views (
  website_id uuid not null references public.managed_websites(id) on delete cascade,
  article_id uuid not null,
  day date not null,
  views integer not null default 0 check (views >= 0),
  primary key (article_id, day),
  foreign key (website_id, article_id)
    references public.blog_articles(website_id, id) on delete cascade
);

do $migration$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'blog_articles_series_fk'
      and conrelid = 'public.blog_articles'::regclass
  ) then
    alter table public.blog_articles
      add constraint blog_articles_series_fk
      foreign key (website_id, series_id)
      references public.blog_series(website_id, id)
      on delete set null (series_id);
  end if;
  if not exists (
    select 1 from pg_constraint where conname = 'blog_articles_series_position_check'
      and conrelid = 'public.blog_articles'::regclass
  ) then
    alter table public.blog_articles
      add constraint blog_articles_series_position_check
      check (series_position is null or series_position between 1 and 999);
  end if;
end
$migration$;

create index if not exists blog_articles_created_by_idx on public.blog_articles (created_by);
create index if not exists blog_articles_updated_by_idx on public.blog_articles (updated_by);
create index if not exists blog_articles_featured_idx
  on public.blog_articles (website_id, published_at desc)
  where featured and status = 'published';
create index if not exists blog_articles_scheduled_idx
  on public.blog_articles (website_id, scheduled_at) where status = 'scheduled';
create index if not exists blog_articles_series_idx
  on public.blog_articles (website_id, series_id, series_position) where series_id is not null;

create index if not exists blog_article_revisions_article_idx
  on public.blog_article_revisions (article_id, created_at desc);
create index if not exists blog_article_revisions_created_by_idx
  on public.blog_article_revisions (created_by) where created_by is not null;
create index if not exists blog_comments_article_idx
  on public.blog_comments (article_id, status, created_at);
create index if not exists blog_comments_inbox_idx
  on public.blog_comments (website_id, status, created_at desc);
create index if not exists blog_comments_parent_idx
  on public.blog_comments (parent_id) where parent_id is not null;
create index if not exists blog_comments_ratelimit_idx
  on public.blog_comments (ip_hash, created_at desc) where ip_hash is not null;
create index if not exists blog_comments_moderated_by_idx
  on public.blog_comments (moderated_by) where moderated_by is not null;
create unique index if not exists blog_subscribers_email_idx
  on public.blog_subscribers (website_id, lower(email));
create index if not exists blog_subscribers_ratelimit_idx
  on public.blog_subscribers (ip_hash, created_at desc) where ip_hash is not null;
create index if not exists blog_article_daily_views_site_day_idx
  on public.blog_article_daily_views (website_id, day desc);

alter table public.blog_series enable row level security;
alter table public.blog_article_revisions enable row level security;
alter table public.blog_comments enable row level security;
alter table public.blog_subscribers enable row level security;
alter table public.blog_article_daily_views enable row level security;

revoke all on public.blog_series, public.blog_article_revisions, public.blog_comments,
  public.blog_subscribers, public.blog_article_daily_views from public, anon, authenticated;
grant all on public.blog_series, public.blog_article_revisions, public.blog_comments,
  public.blog_subscribers, public.blog_article_daily_views to service_role;

create or replace function public.blog_article_view_totals(
  p_website_id uuid, p_days integer default null
) returns table(article_id uuid, views bigint)
language sql stable set search_path = public
as $function$
  select v.article_id, sum(v.views)::bigint
  from public.blog_article_daily_views v
  where v.website_id = p_website_id
    and (p_days is null or v.day >= ((now() at time zone 'utc')::date - greatest(p_days, 1)))
  group by v.article_id;
$function$;

revoke all on function public.blog_article_view_totals(uuid, integer) from public, anon, authenticated;
grant execute on function public.blog_article_view_totals(uuid, integer) to service_role;
