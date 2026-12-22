# Global Search

The command palette supports cross-module search from the top bar (Ctrl/Cmd + K).

## Searchable records
- Projects: name and description, for users with `projects.read`.
- Documents: title and plain-text body, for users with `documents.read`.
- Managed websites and portfolio content, for users with `portfolio.read`.
- Administrator profiles, for users with `users.read`.
- Audit events, for users with `audit.read`.

## Security boundaries
- The API checks each module permission on the server before querying its records.
- It uses a server-only Supabase client; no privileged key is sent to the browser.
- Password Vault contents, credentials, secrets, and raw document JSON are never searched or returned.
- Queries require at least two characters, are capped at 80 characters, and return at most 24 results.
- Responses are private and not cached.
