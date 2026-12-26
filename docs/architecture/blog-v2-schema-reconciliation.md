# Blog V2 Production Schema Reconciliation

**Audit date:** 2026-12-26  
**Repository baseline:** `main` at `89e2ff3536122c17e3b8061715bbf5b1e1c7994a`  
**Scope:** read-only inspection of the deployed Blog application and the connected Supabase Production schema.

## Executive finding

The Production database contains a Blog V2 schema, while the repository does not contain the Supabase project configuration or the SQL migration sources needed to reproduce it. The database migration ledger records the Blog migration entries below, but the corresponding files could not be found at the expected repository paths.

This is a source-control and environment-reproducibility gap. It is not evidence that the current Production database is missing these objects.

No schema changes, data mutations, or deployments were performed during this audit.

## Production migration ledger

The connected database records these Blog-related migration entries:

| Database version | Recorded migration name |
| --- | --- |
| `20261224152741` | `20261224210000_create_portfolio_blog` |
| `20261224153051` | `blog_relation_fk_indexes` |
| `20261226124308` | `20261226193600_blog_scheduled_publication` |
| `20261226124813` | `blog_v2_platform` |
| `20261226124925` | `blog_taxonomy_counts` |

The migration ledger's version and name must be preserved as separate fields. Do not rename or recreate historical versions merely to make filenames appear consistent.

## Current Blog data model

All eleven Blog tables exist in the Production `public` schema:

| Table | Purpose |
| --- | --- |
| `blog_articles` | Article identity, content, publication state, SEO, featured flag and series assignment |
| `blog_categories` | Category taxonomy and category SEO fields |
| `blog_tags` | Tag taxonomy |
| `blog_article_categories` | Article/category many-to-many relation |
| `blog_article_tags` | Article/tag many-to-many relation |
| `blog_slug_redirects` | Permanent old-slug to new-slug redirects |
| `blog_series` | Ordered editorial series |
| `blog_article_revisions` | Article content snapshots |
| `blog_comments` | Moderated article comments and author replies |
| `blog_subscribers` | Newsletter subscriber records |
| `blog_article_daily_views` | Per-article daily view aggregates |

The schema already contains useful constraints: unique website-scoped article/category/tag/series slugs, status checks, length limits, HTTPS checks for canonical and image URLs, JSON content size limits, and website-scoped foreign keys.

The `blog_articles` table also has `featured`, `series_id`, `series_position`, and `allow_comments` fields. The current editor/public implementation does not yet expose all of these capabilities.

## Database functions

The following Blog functions exist in Production:

- `rename_blog_article_slug(p_website_id, p_article_id, p_new_slug)`
- `blog_taxonomy_counts(p_website_id)`
- `increment_blog_article_view(p_website_id, p_article_id)`
- `blog_article_view_totals(p_website_id, p_days)`
- `publish_due_blog_articles(p_website_id)`

The inspected functions are not marked `SECURITY DEFINER`. Their execution grants are limited to the database owner and `service_role`.

## Access control

- RLS is enabled on every Blog table.
- `anon` and `authenticated` do not have direct table privileges for Blog data.
- `service_role` is granted the required table privileges.
- The current application reads and mutates Blog data through a server-only service-role client after DATACENTER permission checks.
- The Blog tables currently have no RLS policies. This is consistent with the present service-role-only table access design, but it should remain an explicit and reviewed decision. Do not add broad policies simply to silence the database advisor.
- The `portfolio-media` storage bucket is public-read for public article images; management actions continue through the existing protected Media Library workflow.

Any future change to this access model must be reviewed for anonymous exposure, authorization bypass, and service-role leakage.

## Scheduled publishing

Production has an active `blog-publish-scheduled-articles` pg_cron job scheduled every minute. Recent executions inspected during this audit succeeded.

The job directly changes due articles from `scheduled` to `published`, moves `scheduled_at` to `published_at`, clears `scheduled_at`, and inserts an audit-log record.

**Known integration gap:** the database cron job does not invalidate Next.js route/data caches. A successful database publication can therefore precede visibility of the new article in cached homepage, archive, sitemap, or feed responses.

The current job must not be replaced until its exact SQL and rollback behavior are preserved in source control.

## Application consistency gaps

The current server action `saveBlogArticle` performs article, taxonomy, relation, audit, and revalidation work as separate operations rather than one database transaction. Some relation-delete and audit insert results are not checked. A partial failure can leave a saved article with stale taxonomy links or an incomplete audit trail.

Editing an already-published article writes directly to the public article row. The current preview page is private, but it is not an isolated draft revision.

The revision table exists but is not yet connected to an autosave, manual snapshot, publish snapshot, or restore workflow. No Blog revision trigger was found.

The public data layer and sitemap also have fixed result limits. Category and tag archives derive their article lists from a limited published-article query, so older matching articles may be omitted once the article set grows.

## Source-control recovery requirements

1. Keep Production schema and content unchanged while recovering the migration source.
2. Restore the complete ordered Supabase migration history, not only the Blog files. The repository currently has no `supabase/config.toml` and the checked migration paths are absent.
3. Preserve the database version and recorded name for every historical migration. Do not fabricate the original SQL or claim a reconstructed file is byte-for-byte historical source.
4. Where original SQL cannot be recovered, create a clearly labelled, reviewed schema-baseline/reconciliation migration with a new version after the existing ledger. It must be safe against the actual Production state and tested against a clean disposable database.
5. Reproduce the existing core prerequisites before testing Blog migrations in isolation. The Blog schema references existing `managed_websites`, `audit_logs`, and Auth objects.
6. Compare clean-database schema output with Production before any migration is applied to Production.

A schema snapshot is reference material; it is not a substitute for a complete, replayable migration history.

## Implementation order

1. Restore and validate the Supabase migration source of truth.
2. Introduce a transactional Blog write/publish service, including taxonomy relations, slug redirects, revisions, and audit records.
3. Separate working revisions from the currently published article.
4. Add a single cache invalidation contract for dashboard publishes and scheduled publication.
5. Add paginated public data access and use the existing featured/series fields.
6. Build the public Blog and Blog Control Center on top of the stable contract.

## Non-goals for this reconciliation

- No deletion or rewriting of existing articles, categories, tags, media, or subscriber records.
- No direct Production DDL.
- No change to the existing service-role-only Blog table access model.
- No newsletter, comments, analytics, or Search Console integration is enabled merely because its table or function exists.
