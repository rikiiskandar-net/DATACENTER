update storage.buckets set allowed_mime_types=array['image/jpeg','image/png','image/webp','image/gif','image/avif'] where id='portfolio-media';
alter table public.website_media drop constraint if exists website_media_mime_type_check;
alter table public.website_media add constraint website_media_mime_type_check check(mime_type in ('image/jpeg','image/png','image/webp','image/gif','image/avif'));
create index if not exists website_content_created_by_idx on public.website_content(created_by) where created_by is not null;
create index if not exists website_content_updated_by_idx on public.website_content(updated_by) where updated_by is not null;
create index if not exists website_media_created_by_idx on public.website_media(created_by) where created_by is not null;
create index if not exists website_content_revisions_website_idx on public.website_content_revisions(website_id);
create index if not exists website_content_revisions_changed_by_idx on public.website_content_revisions(changed_by) where changed_by is not null;
