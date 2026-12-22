# Operations Intelligence

## Notification Center
The top-bar activity bell reads the latest audit events only for accounts with `audit.read`. Each administrator's read cursor is stored server-side in `user_notification_state`, so unread state is consistent across devices. The feed is audit-backed and does not create duplicate notification records.

## Dashboard Analytics
Overview displays live server-side counts for active projects, documents, managed websites, active accounts, and audit events in the last 24 hours. Failed queries are shown as unavailable rather than reported as zero.

## Advanced Audit
The audit page includes a summary of the latest 500 records: event count, failed/denied outcomes, security-related action categories, and distinct actors. These are operational indicators, not an intrusion-detection system or a complete authentication-attempt feed.
