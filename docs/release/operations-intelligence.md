# Operations Intelligence Release

This release adds:
- A persistent, per-administrator read cursor for the audit-backed activity bell.
- Server-side operational counts on the Overview dashboard.
- Audit review metrics for recent outcomes, security-related action categories, and distinct actors.

All privileged reads and writes remain server-side. The notification feed is visible only to users with `audit.read`; the summary indicators are based on existing records and do not claim to provide intrusion detection.
