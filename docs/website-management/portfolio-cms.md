# Personal Portfolio CMS

## Ownership and routes
- DATACENTER navigation: Web Management → Personal Portfolio.
- CMS overview and content editor: `/web-management/portfolio`.
- Media Library: `/web-management/portfolio/media`.
- Revision history: `/web-management/portfolio/history`.
- Website identity and SEO: `/web-management/portfolio/settings`.
- Public site hostnames are rewritten by `src/proxy.ts` to `/portfolio`; DATACENTER remains on `datacenter.rikiiskandar.my.id`.

## Data isolation and authorization
- Website registry row: `managed_websites.site_key = personal-portfolio`.
- All content and media records are scoped to `website_id`.
- CMS reads require `portfolio.read`; mutations require `portfolio.manage`.
- Database tables have RLS enabled and no direct `anon` / `authenticated` table grants. Server actions use the server-only Supabase admin client after permission checks.
- Public portfolio queries only `website_content.status = published`. Draft, scheduled, archived, and trash rows are not exposed.
- Never move the service-role key or admin client into a client component.

## Content model
All content is stored in `website_content`; `body` and `metadata` are JSON objects.

### Profile
- `content_type: profile`, `slug: profile` (one profile record per website).
- `title`: display name; `excerpt`: short headline; `body.text`: biography.
- `metadata`: `name`, `headline`, `email`, `location`, `avatarUrl`, `coverUrl`, `socialLinks: [{ label, url }]`.

### Project
- `content_type: project`.
- `title`: project name; `excerpt`: short description; `body.text`: longer description.
- `metadata`: `type`, `status`, `stack: string[]`, `href`, `imageUrl`, `className`, `mark`.

### Gallery
- `content_type: gallery`.
- `title`: item title; `excerpt`: caption.
- `metadata`: `imageUrl`, `style` (e.g. gallery-blue, gallery-green, gallery-yellow, gallery-lilac), `symbol`.

### Journal and Development Log
- `content_type: journal` or `development_log`.
- `title`: entry title; `excerpt`: summary; `body.text`: content.
- Development Log metadata supports `date` and `category`.

## Initial content
- Migration `20261219_portfolio_seed_existing_content.sql` imports the current editorial profile, project cards, visual notes, and development journey as published CMS rows. This keeps the public page visually/content-wise stable while making those items editable in DATACENTER.
- Journal starts empty so no invented articles appear.

## Publishing and revisions
- Supported statuses: draft, published, scheduled, archived, trash.
- Scheduled records require a future `scheduled_at` timestamp.
- Supabase Cron job `portfolio-publish-scheduled-content` runs every minute and publishes due rows.
- A database trigger captures the previous content snapshot on updates in `website_content_revisions`.
- Restore creates a new Draft from the selected snapshot; it does not silently republish older content.
- Public page uses ISR with a 60-second revalidation window so scheduled publishes appear without a manual deploy.

## Media Library
- Supabase Storage bucket: `portfolio-media` (public read, server-only writes).
- Accepted formats: JPEG, PNG, WebP, GIF, AVIF.
- Maximum file size: 8 MB.
- Upload action checks MIME allowlist, size, and file signature before Storage upload.
- Object paths are namespaced under `personal-portfolio/`; metadata is stored in `website_media`.
- Use the public URL in content metadata fields such as `avatarUrl`, `coverUrl`, or `imageUrl`.

## Website settings
- `managed_websites.name` and `primary_domain` store website identity.
- `managed_websites.settings.seo` stores `title`, `description`, and `ogImageUrl`.
- Public page `generateMetadata` reads these values for document title, description, Open Graph, and Twitter metadata.

## Maintenance notes
- Keep the editorial public layout in `src/app/portfolio/portfolio-view.tsx` and `portfolio.css`; do not rebuild the dashboard shell to change portfolio content.
- Keep public rendering server-side and published-only.
- Preserve the static editorial fallback until the owner publishes replacement content.
- Any new CMS content type must update the database check constraint, CMS editor, public query mapper, and this document.
- Do not merge to `main` without explicit owner authorization.


## Public rendering resilience
- `src/app/portfolio/page.tsx` shares the website/settings and published-content read through React `cache()` so `generateMetadata()` and the page reuse one request-scoped snapshot.
- Supabase result errors and thrown connection/client errors are logged server-side; the public page continues with its editorial fallback content instead of failing the request.
- External image URLs (profile avatar/cover, project images, gallery images, and Open Graph image) must use HTTPS. Non-HTTPS gallery image URLs are ignored just like other public portfolio images.
- The public layout keeps its responsive Bento project presentation and zig-zag desktop gallery; on narrow screens the gallery becomes a horizontal reel.
- Project descriptions and technology stacks, plus Journal and Development Log images, are rendered from their CMS metadata on the public portfolio.
