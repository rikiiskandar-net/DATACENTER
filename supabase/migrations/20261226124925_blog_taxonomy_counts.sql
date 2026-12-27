-- Reconstructed source for the already-applied Production migration:
-- 20261226124925_blog_taxonomy_counts
-- Keep the aggregation server-only; the public Data API must not execute this function.

create or replace function public.blog_taxonomy_counts(p_website_id uuid)
returns table(kind text, id uuid, articles bigint)
language sql stable set search_path = public
as $function$
  select 'category'::text, ac.category_id, count(*)::bigint
  from public.blog_article_categories ac
  join public.blog_articles a on a.id = ac.article_id and a.website_id = ac.website_id
  where ac.website_id = p_website_id and a.status = 'published' and a.published_at <= now()
  group by ac.category_id
  union all
  select 'tag'::text, at.tag_id, count(*)::bigint
  from public.blog_article_tags at
  join public.blog_articles a on a.id = at.article_id and a.website_id = at.website_id
  where at.website_id = p_website_id and a.status = 'published' and a.published_at <= now()
  group by at.tag_id;
$function$;

revoke all on function public.blog_taxonomy_counts(uuid) from public, anon, authenticated;
grant execute on function public.blog_taxonomy_counts(uuid) to service_role;
