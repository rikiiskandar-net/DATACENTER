insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('portfolio-media', 'portfolio-media', true, 8388608, array['image/jpeg','image/png','image/webp','image/gif','image/avif'])
on conflict (id) do update set public = true, file_size_limit = 8388608, allowed_mime_types = excluded.allowed_mime_types;

create policy "Portfolio media public read"
on storage.objects for select to anon, authenticated
using (bucket_id = 'portfolio-media');

create table if not exists public.website_media (
  id uuid primary key default gen_random_uuid(),
  website_id uuid not null references public.managed_websites(id) on delete cascade,
  storage_path text not null unique,
  file_name text not null check (length(btrim(file_name)) between 1 and 255),
  mime_type text not null check (mime_type in ('image/jpeg','image/png','image/webp','image/gif','image/avif')),
  file_size bigint not null check (file_size > 0 and file_size <= 8388608),
  alt_text text not null default '' check (length(alt_text) <= 300),
  created_by uuid references public.user_profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists website_media_site_created_idx on public.website_media (website_id, created_at desc) where deleted_at is null;
alter table public.website_media enable row level security;
revoke all on table public.website_media from anon, authenticated;
grant select, insert, update, delete on table public.website_media to service_role;
revoke truncate, references, trigger on table public.website_media from service_role;
comment on table public.website_media is 'Website-scoped media library metadata. Binary objects live in Supabase Storage.';