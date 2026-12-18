# Documents Workspace

## Product intent

Documents is a personal document workspace inside DATACENTER. It is not a public CMS and it is not a shared team drive in the first release. Every authenticated user owns an isolated document space.

Route: `/documents`
Navigation: Workspace → Documents
Editor: Tiptap v3 (ProseMirror)
Persistence: Supabase PostgreSQL, Tiptap JSON in JSONB
Authorization: server-side `documents.read` and `documents.manage`

## UX direction

- Premium Operations Console visual language; Plus Jakarta Sans; existing Google/macOS palette.
- Main Content only. Do not redesign the global sidebar or topbar.
- Documents landing page has a clear title/hero, New Document action, search, view toggle, and recent documents.
- Internal navigation: All Documents, My Notes, Favorites, Recently Edited, Trash, and user-created folders.
- Grid and list views share the same filters and sorting.
- The editor is a focused writing surface: centered readable page width, generous line-height, calm canvas, compact sticky toolbar, contextual bubble menu, slash-command menu, and Focus Mode.
- Mobile layout collapses navigation and toolbar without horizontal overflow.
- Accessible keyboard navigation, visible focus states, reduced-motion support, and clear empty/loading/error states.

## Editor capability scope

### First release
- Paragraphs and headings H1–H3
- Bold, italic, underline, strike, inline code
- Text alignment
- Bullet, ordered, and task lists
- Blockquote, horizontal rule, code block
- Links
- Tables
- Undo/redo
- Slash commands for inserting common blocks
- Bubble toolbar on selected text
- Autosave with explicit Saving / Saved / Offline / Failed state

### Follow-up
- Image uploads through a private Supabase Storage bucket with owner-scoped paths and policies
- Templates (Meeting Notes, Daily Journal, Project Documentation, Business Plan, Blank)
- Version history with restore
- Export to TXT, Markdown, PDF, and DOCX
- Rich document search across title and extracted text
- Sharing/collaboration only after ownership and permission boundaries are designed

## Data model

### documents
- id UUID primary key
- owner_id UUID references auth.users(id), indexed
- folder_id UUID nullable
- title text, bounded length
- content JSONB containing a validated Tiptap document
- plain_text text for search and previews (server-derived from validated editor JSON; never trusted from client)
- icon text nullable
- is_favorite boolean
- status active / trashed
- created_at, updated_at, deleted_at timestamps

### document_folders
- id UUID primary key
- owner_id UUID references auth.users(id)
- name text, bounded length
- color text nullable (validated token, not arbitrary CSS)
- created_at, updated_at

### document_versions
- id UUID primary key
- document_id UUID
- owner_id UUID
- title text
- content JSONB
- created_at
- created_by UUID
- indexed by owner_id, document_id, created_at DESC
- snapshots are created on explicit restore points / meaningful edits, not every keystroke

## Security and data access

- Every read and mutation calls `requirePermission` on the server.
- Every query is scoped by authenticated `owner_id`; never accept owner_id from client input.
- Service-role operations happen only after authorization. Never expose service_role to the browser.
- RLS is enabled on all public tables. Revoke direct anon/authenticated table grants; server actions use the service client after permission checks.
- The first release grants Documents permissions only to the existing admin and super_admin roles, consistent with the current platform model. Do not silently grant access to invited admins unless role policy is explicitly changed.
- Validate title, folder ID, document ID, document JSON structure, allowed node/mark types, maximum document size, and maximum nesting depth on the server.
- Derive plain_text server-side from the validated JSON; do not accept it as authoritative client data.
- Never render arbitrary HTML from document content. Tiptap JSON is the canonical source; sanitize any imported/exported HTML.
- Audit only generic event codes and resource IDs. Never put document body text in audit metadata, logs, analytics, or error messages.
- Autosave mutations are rate-limited/debounced and use updated_at optimistic concurrency to prevent stale tabs silently overwriting newer content.
- Trash is soft-delete first; permanent deletion is a separate retention/purge operation.

## Autosave and editing behavior

- Debounce writes (target 700–1000 ms after the last editor transaction).
- Do not issue overlapping saves for the same document.
- Flush pending changes on explicit navigation / editor unmount where possible; warn if a save is still pending or failed.
- Maintain local unsaved editor state while a save is in flight.
- Use optimistic concurrency with the last known updated_at/version token. On conflict, preserve the local draft and offer reload/keep-copy rather than silently overwriting.
- A successful save updates the document's updated_at and saved status.
- New document creation is server-authorized; first content save follows the same validation path.

## Delivery plan

1. Foundation: schema, ownership, permissions, server actions, Documents landing page, create/open/rename/move/favorite/trash.
2. Editor: Tiptap v3, toolbar, slash commands, tables, task lists, focus mode, responsive editing.
3. Reliability: autosave state machine, conflict detection, search, folders, tags.
4. Advanced: version history, templates, export, image attachments.

## Acceptance criteria

- A user cannot read, modify, move, restore, or delete another user's documents by changing an ID.
- Unauthenticated and unauthorized users cannot call server actions directly.
- Document content is stored as JSONB and validated server-side.
- Saving and switching documents does not lose the latest successful edit.
- Concurrent stale edits never silently overwrite a newer version.
- Light/dark themes and desktop/mobile layouts remain usable.
- TypeScript, ESLint, production build, and focused authorization/editor tests pass before Production deployment.
