
-- Project handoff documents and immutable revision history.
create table public.project_documents (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  document_key text not null default 'handoff' check (document_key = 'handoff'),
  title text not null check (length(btrim(title)) between 1 and 120),
  content text not null check (length(content) <= 100000),
  version integer not null default 1 check (version > 0),
  created_by uuid references public.user_profiles(id) on delete set null,
  updated_by uuid references public.user_profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, document_key)
);
create table public.project_document_revisions (
  id bigint generated always as identity primary key,
  document_id uuid not null references public.project_documents(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  version integer not null check (version > 0),
  title text not null,
  content text not null check (length(content) <= 100000),
  change_summary text not null default 'Updated handoff document',
  created_by uuid not null references public.user_profiles(id),
  created_at timestamptz not null default now(),
  unique (document_id, version)
);
create index project_documents_project_idx on public.project_documents(project_id);
create index project_document_revisions_project_version_idx on public.project_document_revisions(project_id, version desc);
alter table public.project_documents enable row level security;
alter table public.project_document_revisions enable row level security;
revoke all on table public.project_documents from anon, authenticated, service_role;
revoke all on table public.project_document_revisions from anon, authenticated, service_role;
grant select on table public.project_documents to service_role;
grant select on table public.project_document_revisions to service_role;
revoke all on sequence public.project_document_revisions_id_seq from anon, authenticated, service_role;
create trigger project_documents_set_updated_at before update on public.project_documents
for each row execute function app_private.set_updated_at();
create or replace function app_private.prevent_project_document_revision_mutation()
returns trigger language plpgsql set search_path = ''
as $$
begin
  raise exception 'Project document revisions are immutable.';
end;
$$;
revoke all on function app_private.prevent_project_document_revision_mutation() from public, anon, authenticated;
create trigger project_document_revisions_prevent_mutation before update or delete on public.project_document_revisions
for each row execute function app_private.prevent_project_document_revision_mutation();

create or replace function public.save_project_handoff(
  p_project_id uuid, p_title text, p_content text, p_change_summary text, p_actor_id uuid, p_expected_version integer
)
returns table(document_id uuid, version integer)
language plpgsql security definer set search_path = ''
as $$
declare
  v_document_id uuid;
  v_current_version integer;
  v_next_version integer;
  v_actor_email text;
  v_action text;
begin
  if p_project_id is null or p_actor_id is null then raise exception 'invalid_request'; end if;
  if p_title is null or length(btrim(p_title)) < 1 or length(p_title) > 120 then raise exception 'invalid_title'; end if;
  if p_content is null or length(p_content) > 100000 then raise exception 'invalid_content'; end if;
  if p_change_summary is null or length(btrim(p_change_summary)) < 1 or length(p_change_summary) > 240 then raise exception 'invalid_change_summary'; end if;
  if p_expected_version is null or p_expected_version < 0 then raise exception 'invalid_expected_version'; end if;
  if not exists (select 1 from public.projects p where p.id = p_project_id) then raise exception 'project_not_found'; end if;
  select up.email into v_actor_email from public.user_profiles up where up.id = p_actor_id and up.account_status = 'active';
  if v_actor_email is null then raise exception 'actor_not_active'; end if;
  if not exists (
    select 1 from public.user_roles ur
    join public.role_permissions rp on rp.role_id = ur.role_id
    join public.permissions perm on perm.id = rp.permission_id
    where ur.user_id = p_actor_id and perm.code = 'projects.manage'
  ) then raise exception 'permission_denied'; end if;
  select d.id, d.version into v_document_id, v_current_version
  from public.project_documents d where d.project_id = p_project_id and d.document_key = 'handoff' for update;
  if v_document_id is null then
    if p_expected_version <> 0 then raise exception 'version_conflict'; end if;
    v_next_version := 1;
    insert into public.project_documents(project_id, document_key, title, content, version, created_by, updated_by)
    values (p_project_id, 'handoff', btrim(p_title), p_content, v_next_version, p_actor_id, p_actor_id)
    returning id into v_document_id;
    v_action := 'project.handoff.created';
  else
    if v_current_version <> p_expected_version then raise exception 'version_conflict'; end if;
    v_next_version := v_current_version + 1;
    update public.project_documents set title = btrim(p_title), content = p_content, version = v_next_version, updated_by = p_actor_id where id = v_document_id;
    v_action := 'project.handoff.updated';
  end if;
  insert into public.project_document_revisions(document_id, project_id, version, title, content, change_summary, created_by)
  values (v_document_id, p_project_id, v_next_version, btrim(p_title), p_content, btrim(p_change_summary), p_actor_id);
  insert into public.audit_logs(actor_id, actor_email, action, resource_type, resource_id, outcome, metadata)
  values (p_actor_id, v_actor_email, v_action, 'project', p_project_id::text, 'success',
    jsonb_build_object('document_id', v_document_id, 'version', v_next_version, 'title', btrim(p_title)));
  return query select v_document_id, v_next_version;
end;
$$;
revoke all on function public.save_project_handoff(uuid, text, text, text, uuid, integer) from public, anon, authenticated;
grant execute on function public.save_project_handoff(uuid, text, text, text, uuid, integer) to service_role;

insert into public.projects(name, slug, description, project_type, status, website_url, repository_url, accent_color, created_by, metadata)
values ('DATACENTER', 'datacenter-platform',
  'Personal Digital Operations Platform for managing projects, infrastructure, access, documentation, and operations.',
  'web_application', 'active', 'https://datacenter-ixdr-404.vercel.app',
  'https://github.com/rikiiskandar-net/DATACENTER', 'blue',
  '644a3484-bba7-49fc-8dfe-47573fbf8810', jsonb_build_object('platform_self_project', true))
on conflict (slug) do nothing;

with project_record as (select id from public.projects where slug = 'datacenter-platform'),
new_document as (
  insert into public.project_documents(project_id, document_key, title, content, version, created_by, updated_by)
  select p.id, 'handoff', 'DATACENTER — Project Handoff', $handoff$

# DATACENTER — Project Handoff

> Purpose: authoritative project context for the next developer or AI agent.
> Last verified baseline: 17 December 2026.
> Update this document whenever architecture, production state, security policy, or implementation status changes.

## 1. Project overview

DATACENTER is a private, cloud-first Personal Digital Operations Platform. It is intended to become a central workspace for managing digital projects, repositories, deployments, databases, infrastructure, files, security, monitoring, automation, integrations, and operational history.

The product is being built incrementally. Prefer a reliable modular monolith over premature microservices. Do not present planned integrations or placeholder screens as working capabilities.

Production URL: https://datacenter-ixdr-404.vercel.app
Repository: https://github.com/rikiiskandar-net/DATACENTER
Supabase project reference: ryhmytayzlsmunuxavnv
Vercel project: datacenter (current team: ixdr-404)

## 2. Architecture and technology

- Next.js App Router, React, TypeScript strict mode.
- Tailwind CSS v4.
- HeroUI v3 for main content components; existing Radix-based primitives are retained where appropriate.
- Solar Icons v2, using per-icon imports and a mix of Linear, Bold, and Bold Duotone styles.
- Plus Jakarta Sans is the primary interface font.
- Supabase PostgreSQL and Supabase Auth.
- Zod for validation; Vitest and Playwright are the intended testing tools.
- Vercel for hosting and deployments; GitHub is the source of truth.
- Node.js 24.x on Vercel.
- next-intl for English and Indonesian localization.

Architecture principles:
- Modular monolith with clear domain boundaries; server-first implementation.
- Keep provider-specific code behind integration boundaries.
- Enforce authorization on the server. UI visibility is never an authorization control.
- Use least privilege, RLS, explicit grants, audit logging, and safe recovery for sensitive operations.
- Never place credentials, access tokens, passwords, or provider secrets in browser code, project metadata, documentation, or ordinary database records.
- Avoid broad rewrites. Extend existing patterns and shared components.

## 3. Authentication and authorization

- Supabase Auth Email + Password is the identity provider.
- Public registration is disabled.
- The initial Super Admin was provisioned manually in Supabase Auth and then activated/assigned in the application database.
- Additional administrators are invited by the Super Admin; invitations are single-use, expire after seven days, and store only a cryptographic token hash.
- The application database is the source of truth for account status, role assignments, and granular permissions.
- Roles currently include Super Admin and Admin.
- Permissions use module.action codes, including dashboard.read, users.read/manage, audit.read, and projects.read/manage.
- Server-side guards use requirePermission() and hasPermission() from the authorization module.
- Never grant privileges based only on successful authentication, email address, user-editable metadata, or hidden UI elements.
- Never use Supabase user_metadata for authorization decisions.

## 4. Implemented capabilities

### Platform shell
- Responsive dashboard shell with collapsible desktop sidebar, mobile navigation drawer, topbar, breadcrumbs, command palette, and theme switching.
- Light and dark themes with restrained Google-inspired semantic accents and macOS-inspired surface refinement.
- English (default) and Indonesian (secondary) localization through next-intl and the NEXT_LOCALE cookie.

### Identity and administration
- Email/password login and sign-out.
- Profile synchronization after Auth user creation; new profiles start pending and receive no role automatically.
- Granular server-side RBAC.
- Admin Management: invitation, role assignment, account deactivation, and invitation revocation.
- Read-only audit log with append-only database protection.

### Project management
- Project registry with create, update, archive, search, and filters.
- Project detail and settings pages.
- Environment registry and provider reference records for GitHub, Vercel, Supabase, and custom providers.
- Project activity is sourced from the shared audit_logs table.
- Provider reference records are metadata only. They do not establish an authenticated provider connection or live synchronization.
- Deployment history and live telemetry are not implemented yet.

### Project handoff documentation
- A per-project handoff document is being introduced as the authoritative context for future agents.
- The active document is versioned; prior snapshots are retained in immutable revision history.
- Saving is permission-checked, version-aware, and audit logged.
- The DATACENTER self-project record is registered in the project registry.

## 5. Database and security model

Core tables include user_profiles, roles, permissions, user_roles, role_permissions, admin_invitations, audit_logs, system_settings, and projects.

Project domain tables include project_environments and project_integrations. Handoff documentation uses project_documents and project_document_revisions.

Security requirements:
- RLS is enabled on exposed application tables.
- Sensitive tables are not directly accessible to anon or authenticated roles.
- Project and handoff reads are performed server-side after permission checks.
- Mutations are server actions; privileged Supabase access is used only after server-side authorization.
- audit_logs is append-only; revisions are immutable.
- The save_project_handoff database function is executable by service_role only and independently checks that the actor is active and has projects.manage.
- Supabase secret keys must remain server-side environment variables. Never copy them into this document, Git, logs, or client bundles.

## 6. Current project structure

Relevant application areas:
- src/app/(dashboard)/ — authenticated dashboard routes.
- src/app/(dashboard)/projects/ — project registry, detail, settings, and handoff routes.
- src/app/actions/locale.ts — locale preference action.
- src/lib/auth/authorization.ts — server-side permission guards.
- src/lib/supabase/ — browser, server, and admin Supabase clients.
- src/components/dashboard-shell.tsx — global dashboard shell.
- src/components/content/ — shared page containers, headers, and sections.
- src/messages/en.json and src/messages/id.json — localization catalogs.
- supabase/migrations/ — database schema history.
- docs/ — architecture, security, frontend, and module documentation.

## 7. Deployment and source control

- GitHub repository: rikiiskandar-net/DATACENTER.
- Vercel project is linked to that repository and uses Node.js 24.x.
- Production domain: datacenter-ixdr-404.vercel.app.
- Baseline production deployment was verified READY on 17 December 2026 for commit be5fa4657cd3480b7744405f3c193a21b159d6b4.
- That production deployment was promoted from the project-management feature branch. The feature branch workflow has not implied a merge to main.
- The default branch is main. Do not merge feature branches into main without explicit authorization.
- The user authorized production deployment after CI passes. Do not repeatedly request preview approval when the agreed checks pass.
- After a change: run typecheck, lint, production build, and relevant tests; deploy to Production only after checks pass; verify deployment state and alias. Report only checks actually observed.

## 8. Known gaps and pending work

- GitHub, Vercel, and Supabase provider API integrations are not implemented in the DATACENTER application.
- Project provider references are not OAuth connections and do not contain credentials.
- Deployment events, live build logs, repository synchronization, infrastructure telemetry, and automated notifications are not implemented.
- Project membership and multi-user project collaboration are deferred.
- Project UI still needs continued responsive and accessibility QA.
- End-to-end browser coverage is not yet comprehensive.
- The repository has been public during this initial development phase; do not assume it is private.

## 9. Recommended next steps

1. Complete and verify the project handoff documentation module and keep this document current.
2. Improve project-level operational visibility without claiming live provider data before integrations exist.
3. Add provider integrations only when the user explicitly prioritizes them; keep credentials server-side and isolated per provider.
4. Expand automated tests, especially authorization, server actions, revision history, and concurrency behavior.
5. Review production behavior and accessibility on desktop and mobile after each substantial UI change.

## 10. Instructions for the next AI agent or developer

Before making changes:
1. Read this handoff document and the relevant module documentation.
2. Inspect the actual repository branch, latest commit, CI status, database migrations, and current Vercel deployment. This document is context, not proof of the current live state.
3. Verify existing implementations before recreating features.
4. Preserve the approved architecture, design system, localization, security model, and deployment workflow.
5. Do not expose or request secret keys, passwords, access tokens, or other credentials.
6. Do not claim that an integration, deployment feed, test, or production change exists unless verified.
7. Prefer focused, reversible changes. Keep database migrations, application code, and documentation in sync.
8. Do not merge to main without explicit authorization. Production deployment is allowed after the agreed CI checks pass.

When completing work, update this handoff document with:
- What changed and why.
- Relevant files, migrations, and commit SHA.
- Database changes and security implications.
- Tests and CI results.
- Deployment ID, target, URL, and verification result.
- Remaining risks, known issues, and next recommended action.

## 11. Change log

- 2026-12-17: Initial handoff baseline created from the verified DATACENTER architecture and project-management implementation.

$handoff$, 1, '644a3484-bba7-49fc-8dfe-47573fbf8810', '644a3484-bba7-49fc-8dfe-47573fbf8810'
  from project_record p
  on conflict (project_id, document_key) do nothing
  returning id, project_id, title, content, version, created_by
)
insert into public.project_document_revisions(document_id, project_id, version, title, content, change_summary, created_by)
select id, project_id, version, title, content, 'Initial DATACENTER project handoff baseline', created_by from new_document;

insert into public.audit_logs(actor_id, actor_email, action, resource_type, resource_id, outcome, metadata)
select up.id, up.email, 'project.handoff.seeded', 'project', p.id::text, 'success',
  jsonb_build_object('document_key', 'handoff', 'version', 1)
from public.user_profiles up cross join public.projects p
where up.id = '644a3484-bba7-49fc-8dfe-47573fbf8810' and p.slug = 'datacenter-platform'
  and not exists (select 1 from public.audit_logs al where al.action = 'project.handoff.seeded' and al.resource_id = p.id::text);
