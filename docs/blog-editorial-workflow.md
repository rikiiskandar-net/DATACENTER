# Blog Editorial Workflow

## Article lifecycle
- `draft`: private editorial work; never included in public blog queries or sitemap.
- `scheduled`: requires a future `scheduled_at` timestamp; not publicly visible before publication.
- `published`: visible when `published_at <= now()`.
- `archived`: excluded from public queries and sitemap.

The editor converts the browser's local `datetime-local` value to an ISO timestamp before saving. The server action validates that scheduled timestamps are valid and in the future; client-side checks are only a usability aid.

## Automatic publication
Supabase `pg_cron` runs `blog-publish-scheduled-articles` every minute. The job atomically:
1. Selects rows with `status = 'scheduled'` and `scheduled_at <= now()`.
2. Sets `status = 'published'`, copies `scheduled_at` to `published_at`, and clears `scheduled_at`.
3. Writes `blog.article.auto_published` to `audit_logs`.

The partial index `blog_articles_scheduled_publish_idx` supports the due-article scan. The job is defined by migration `20261226193600_blog_scheduled_publication.sql`.

## Preview
`/blog/preview/[id]` reads saved article content irrespective of lifecycle status. Access requires `blog.manage`; page metadata is `noindex,nofollow`. The preview route does not expose draft content to anonymous visitors.

The editor's **Simpan & pratinjau** action saves the current form first, then navigates to the private preview. For an already-published article, saving updates its live content immediately; use a draft copy if editorial review must not change the current live article.

## Media picker
The blog editor calls the server action `listBlogMedia`, which requires `blog.manage`, scopes results to the personal portfolio website, and returns active image records from the existing Portfolio Media Library. Selecting an asset fills the featured-image URL and existing alt text. Upload and deletion remain in the existing Portfolio Media Library.

## Security boundaries
- All database access uses server-only Supabase service-role client after DATACENTER permission checks.
- Preview and media-list actions require `blog.manage`.
- Scheduled publication is a database job with a narrow predicate; it does not accept user-supplied SQL or arbitrary commands.
- Public blog queries continue to select only published articles whose publication timestamp has arrived.
