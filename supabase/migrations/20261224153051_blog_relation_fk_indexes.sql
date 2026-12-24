create index if not exists blog_article_categories_article_idx
  on public.blog_article_categories (website_id, article_id);
create index if not exists blog_article_tags_article_idx
  on public.blog_article_tags (website_id, article_id);
create index if not exists blog_articles_created_by_idx
  on public.blog_articles (created_by);
create index if not exists blog_articles_updated_by_idx
  on public.blog_articles (updated_by);
