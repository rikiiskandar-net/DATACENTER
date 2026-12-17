# Project Management

Status: initial operational module

## Scope
- Reuses public.projects; no duplicate registry is created.
- Create, update, classify, search, filter, and archive projects.
- Store Development, Preview, Production, and custom environment references.
- Store GitHub, Vercel, Supabase, and custom provider references.
- Record project activity in the existing append-only public.audit_logs table with resource_type=project and resource_id=project UUID.

## Security
- Pages require projects.read or projects.manage.
- Every mutation is a server action that re-checks projects.manage.
- Mutations use the server-only Supabase secret client; the secret is never sent to the browser.
- New tables have RLS enabled, no policies for anon/authenticated, and explicit Data API privileges for service_role only.
- Never store API keys, access tokens, passwords, environment variables, or credentials in project, integration, or environment metadata.
- Provider entries are references only and default to pending. Live synchronization and deployment telemetry are not claimed until provider OAuth/API integrations are implemented and verified.

## Routes
- /projects: registry and counts.
- /projects/new: create project.
- /projects/[projectId]: project overview, repository reference, environments, provider references, deployment-feed state, and audit activity.
- /projects/[projectId]/settings: update or archive project.

## Project types
web_application, website, api_backend, ai_application, experiment, other.

## Provider integration roadmap
1. Implement provider OAuth with narrowly scoped permissions.
2. Store provider credentials only in a dedicated encrypted secrets mechanism; never in these tables.
3. Verify repository, deployment, and environment data against provider APIs before displaying operational status.
4. Persist deployment events with provider IDs and idempotency constraints in a later migration.


## Project handoff documentation

Each project includes a versioned Markdown handoff document. See [Project Handoff Documentation](./project-handoff.md) for data model, permissions, revision behavior, and agent workflow.
