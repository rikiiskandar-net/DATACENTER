# Blog migration reconciliation

## Purpose

The Supabase Production migration ledger was compared with the repository's
supabase/migrations directory on 2026-12-27. This document records the
source-control reconciliation. It does not authorize or request replaying any
migration against the already-migrated Production database.

## Ledger mapping

| Supabase version | Ledger name | Repository source |
| --- | --- | --- |
| 20261224152741 | 20261224210000_create_portfolio_blog | 20261224152741_20261224210000_create_portfolio_blog.sql |
| 20261224153051 | blog_relation_fk_indexes | 20261224153051_blog_relation_fk_indexes.sql |
| 20261226124308 | 20261226193600_blog_scheduled_publication | 20261226124308_blog_scheduled_publication.sql |
| 20261226124813 | blog_v2_platform | 20261226124813_blog_v2_platform.sql |
| 20261226124925 | blog_taxonomy_counts | 20261226124925_blog_taxonomy_counts.sql |

## Reconstructed sources

The blog_v2_platform and blog_taxonomy_counts source files were absent
from Git even though their versions existed in the remote migration ledger.
Their definitions were reconstructed from read-only PostgreSQL catalog
introspection: columns, constraints, indexes, RLS state, grants, and function
definitions.

The reconstructed migration preserves the observed server-mediated security
model: RLS enabled, no direct anon or authenticated table grants, and
execution of the aggregate functions limited to service_role.

## Operational safety

- Production schema and data were not changed during this reconciliation.
- These files represent migrations already recorded as applied remotely.
- Do not manually insert ledger rows or run the files against Production to
  "repair" history.
- For a fresh local database, apply the ordered migration set normally and
  verify the resulting schema against the documented catalog.
- Any future schema change must receive a new timestamped migration; never
  edit these historical sources after this reconciliation is merged.
