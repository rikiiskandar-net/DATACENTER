# Project Handoff Documentation

## Purpose

Each project can own one authoritative Markdown handoff document. It records the verified purpose, architecture, implementation status, operational constraints, known gaps, and instructions for the next developer or AI agent.

## User experience

- Open a project and select **Handoff** in the project navigation.
- Users with `projects.read` can read the current document and revision history.
- Users with `projects.manage` can create or edit the document and restore an earlier revision.
- The editor stores Markdown source directly. It does not execute embedded HTML or scripts.
- Every save creates an immutable snapshot. Restoring an older snapshot creates a new version; prior revisions remain intact.

## Data model

- `project_documents`: one current handoff document per project, keyed by `document_key = 'handoff'`.
- `project_document_revisions`: immutable snapshots with monotonically increasing versions.
- Content is limited to 100,000 characters; title to 120; revision summary to 240.
- The database save function uses optimistic concurrency through `p_expected_version`. A stale editor receives a version-conflict error rather than overwriting a newer save.

## Authorization and audit

- Both tables have RLS enabled and no direct policies for `anon` or `authenticated`.
- Direct table reads are restricted to `service_role`, used only by server-side code after `projects.read`.
- Writes happen through `save_project_handoff`, executable only by `service_role`.
- The database function independently verifies the actor is active and has `projects.manage`.
- Each successful save/restore writes a snapshot and an append-only audit event in one database transaction.
- Revision update/delete is blocked by a database trigger. No hard-delete UI exists.

## Agent workflow

1. Read the project's Handoff document before editing code.
2. Verify current repository state, branch, commit, CI, database schema, and production deployment. The document is context, not live telemetry.
3. Inspect the module documentation and source files relevant to the task.
4. Preserve established architecture, permissions, localization, design tokens, and provider boundaries.
5. Do not assume that a provider reference means a live authenticated integration.
6. After work, update the handoff with changes, files, migrations, checks, deployment state, risks, and next steps.

## DATACENTER baseline

The DATACENTER self-project is registered in the project registry and seeded with the initial handoff document. Keep that document current as the platform evolves.
