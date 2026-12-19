create table if not exists public.website_content_revisions (
  id uuid primary key default gen_random_uuid(),
  content_id uuid not null references public.website_content(id) on delete cascade,
  website_id uuid not null references public.managed_websites(id) on delete cascade,
  title text not null, slug text not null, excerpt text not null default '',
  body jsonb not null default '{}'::jsonb, metadata jsonb not null default '{}'::jsonb,
  status text not null, sort_order integer not null default 0,
  published_at timestamptz, scheduled_at timestamptz,
  changed_by uuid references public.user_profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists website_content_revisions_content_created_idx on public.website_content_revisions (content_id, created_at desc);
alter table public.website_content_revisions enable row level security;
revoke all on table public.website_content_revisions from anon, authenticated;
grant select, insert, update, delete on table public.website_content_revisions to service_role;
revoke truncate, references, trigger on table public.website_content_revisions from service_role;
create or replace function public.capture_website_content_revision()
returns trigger language plpgsql set search_path = public
as $$
begin
 if old.title is distinct from new.title or old.slug is distinct from new.slug or old.excerpt is distinct from new.excerpt or old.body is distinct from new.body or old.metadata is distinct from new.metadata or old.status is distinct from new.status or old.sort_order is distinct from new.sort_order then
  insert into public.website_content_revisions(content_id,website_id,title,slug,excerpt,body,metadata,status,sort_order,published_at,scheduled_at,changed_by)
  values(old.id,old.website_id,old.title,old.slug,old.excerpt,old.body,old.metadata,old.status,old.sort_order,old.published_at,old.scheduled_at,new.updated_by);
 end if;
 return new;
end;
$$;
revoke all on function public.capture_website_content_revision() from public, anon, authenticated;
drop trigger if exists website_content_revision_snapshot on public.website_content;
create trigger website_content_revision_snapshot before update on public.website_content for each row execute function public.capture_website_content_revision();
select cron.unschedule(jobid) from cron.job where jobname='portfolio-publish-scheduled-content';
select cron.schedule('portfolio-publish-scheduled-content','* * * * *',$job$
 update public.website_content set status='published',published_at=scheduled_at,scheduled_at=null,updated_at=now()
 where status='scheduled' and scheduled_at is not null and scheduled_at<=now();
$job$);