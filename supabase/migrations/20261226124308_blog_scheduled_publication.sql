-- Publish scheduled blog articles automatically every minute.
create index if not exists blog_articles_scheduled_publish_idx
  on public.blog_articles (scheduled_at)
  where status = 'scheduled' and scheduled_at is not null;

do $migration$
declare
  existing_job bigint;
begin
  select jobid into existing_job from cron.job
  where jobname = 'blog-publish-scheduled-articles' limit 1;
  if existing_job is not null then perform cron.unschedule(existing_job); end if;
  perform cron.schedule(
    'blog-publish-scheduled-articles',
    '* * * * *',
    $job$
      with published as (
        update public.blog_articles
        set status = 'published', published_at = scheduled_at,
            scheduled_at = null, updated_at = now()
        where status = 'scheduled' and scheduled_at is not null and scheduled_at <= now()
        returning id, slug
      )
      insert into public.audit_logs (actor_id,action,resource_type,resource_id,outcome,metadata)
      select null,'blog.article.auto_published','blog_article',id::text,'success',
        jsonb_build_object('slug',slug,'source','scheduled_publication')
      from published;
    $job$
  );
end
$migration$;
