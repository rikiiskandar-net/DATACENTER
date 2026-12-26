# Blog Editorial Workflow

## Article lifecycle
- `draft`: private editorial work; never included in public blog queries or sitemap.
- `scheduled`: requires a future `scheduled_at` timestamp; not publicly visible before publication.
- `published`: visible when `published_at <= now()`.
- `archived`: excluded from public queries and sitemap.

The editor converts the browser's local `datetime-local` value to an ISO timestamp before saving. The server action validates that scheduled timestamps are valid and in the future; client-side checks are only a usability aid.

## Automatic publication

Production has an active Supabase `pg_cron` job named `blog-publish-scheduled-articles`, scheduled every minute. The job directly updates rows where `status = 'scheduled'` and `scheduled_at <= now()`, copies `scheduled_at` into `published_at`, clears `scheduled_at`, and writes `blog.article.auto_published` to `audit_logs`.

The Production migration ledger records version `20261226124308` with migration name `20261226193600_blog_scheduled_publication`. The corresponding SQL source file is not currently present in the repository. See [Blog V2 Production Schema Reconciliation](./architecture/blog-v2-schema-reconciliation.md) before changing this job or its schema.

**Known limitation:** the database cron job does not call Next.js cache invalidation. A scheduled article can be published in PostgreSQL while cached public routes, sitemap, or RSS responses still contain older content.

## Preview

`/blog/preview/[id]` reads saved article content irrespective of lifecycle status. Access requires `blog.manage`; page metadata is `noindex,nofollow`. The preview route does not expose draft content to anonymous visitors.

The editor's **Simpan & pratinjau** action saves the current form first, then navigates to the private preview. For an already-published article, saving updates its live content immediately; use a draft copy if editorial review must not change the current live article. This is a known workflow limitation, not an isolated draft revision.

## Media picker

The blog editor calls the server action `listBlogMedia`, which requires `blog.manage`, scopes results to the personal portfolio website, and returns active image records from the existing Portfolio Media Library. Selecting an asset fills the featured-image URL and existing alt text. Upload and deletion remain in the existing Portfolio Media Library.

## Security boundaries

- All Blog table access uses a server-only Supabase service-role client after DATACENTER permission checks.
- Preview and media-list actions require `blog.manage`.
- RLS is enabled on Blog tables, and direct `anon` / `authenticated` table privileges are not granted. The current model intentionally routes access through the server permission layer.
- Scheduled publication is a database job with a narrow predicate; it does not accept user-supplied SQL or arbitrary commands.
- Public blog queries select only published articles whose publication timestamp has arrived.

For the production schema inventory, migration-source gap, and approved recovery sequence, see [Blog V2 Production Schema Reconciliation](./architecture/blog-v2-schema-reconciliation.md).
