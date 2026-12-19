-- Project Management domain extension.
-- Reuse public.projects and public.audit_logs; do not create duplicate registries.
alter table public.projects add column if not exists website_url text, add column if not exists repository_url text, add column if not exists icon text not null default 'folder', add column if not exists accent_color text not null default 'blue', add column if not exists archived_at timestamptz;
alter table public.projects
  drop constraint if exists projects_project_type_check,
  add constraint projects_project_type_check check (project_type = any (array['web_application','website','api_backend','ai_application','experiment','other'])),
  drop constraint if exists projects_accent_color_check,
  add constraint projects_accent_color_check check (accent_color = any (array['blue','green','yellow','red','purple'])),
  drop constraint if exists projects_website_url_check,
  add constraint projects_website_url_check check (website_url is null or website_url ~* '^https?://'),
  drop constraint if exists projects_repository_url_check,
  add constraint projects_repository_url_check check (repository_url is null or repository_url ~* '^https?://');
create index if not exists projects_status_updated_at_idx on public.projects(status,updated_at desc);
create index if not exists projects_type_status_idx on public.projects(project_type,status);
create table if not exists public.project_environments (
 id uuid primary key default gen_random_uuid(), project_id uuid not null references public.projects(id) on delete cascade,
 name text not null check(length(trim(name))>0 and length(name)<=80), slug text not null check(slug ~ '^[a-z0-9]+([_-][a-z0-9]+)*$'),
 environment_type text not null default 'custom' check(environment_type=any(array['development','preview','production','custom'])),
 status text not null default 'active' check(status=any(array['active','inactive','degraded','unknown'])),
 deployment_url text check(deployment_url is null or deployment_url ~* '^https?://'), branch_name text,
 is_primary boolean not null default false, last_deployed_at timestamptz,
 metadata jsonb not null default '{}'::jsonb check(jsonb_typeof(metadata)='object'),
 created_by uuid references public.user_profiles(id) on delete set null, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 constraint project_environments_project_slug_key unique(project_id,slug)
);
create index if not exists project_environments_project_type_idx on public.project_environments(project_id,environment_type);
create unique index if not exists project_environments_one_primary_per_type_idx on public.project_environments(project_id,environment_type) where is_primary;
create table if not exists public.project_integrations (
 id uuid primary key default gen_random_uuid(), project_id uuid not null references public.projects(id) on delete cascade,
 provider text not null check(provider=any(array['github','vercel','supabase','custom'])),
 integration_type text not null check(integration_type=any(array['repository','hosting','database','monitoring','other'])),
 display_name text not null check(length(trim(display_name))>0 and length(display_name)<=120), external_id text,
 external_url text check(external_url is null or external_url ~* '^https?://'),
 status text not null default 'connected' check(status=any(array['connected','disconnected','pending','error'])),
 metadata jsonb not null default '{}'::jsonb check(jsonb_typeof(metadata)='object'),
 created_by uuid references public.user_profiles(id) on delete set null, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 constraint project_integrations_identity_key unique(project_id,provider,integration_type,display_name)
);
create index if not exists project_integrations_project_provider_idx on public.project_integrations(project_id,provider);
comment on table public.project_environments is 'Non-secret project environment registry. Deployment events require a verified provider integration.';
comment on column public.project_environments.metadata is 'Non-secret metadata only. Never store environment variables, tokens, passwords, or credentials here.';
comment on table public.project_integrations is 'Project provider references and connection state. This table stores metadata only, never provider credentials.';
comment on column public.project_integrations.metadata is 'Non-secret metadata only. Store credentials in a dedicated secrets manager, never in this JSONB field.';
comment on column public.projects.metadata is 'Non-secret project metadata only. Never store API keys, tokens, passwords, or credentials.';
alter table public.project_environments enable row level security;
alter table public.project_integrations enable row level security;
revoke all on table public.project_environments from anon,authenticated;
revoke all on table public.project_integrations from anon,authenticated;
grant select,insert,update,delete on table public.project_environments to service_role;
grant select,insert,update,delete on table public.project_integrations to service_role;
drop trigger if exists project_environments_set_updated_at on public.project_environments;
create trigger project_environments_set_updated_at before update on public.project_environments for each row execute function app_private.set_updated_at();
drop trigger if exists project_integrations_set_updated_at on public.project_integrations;
create trigger project_integrations_set_updated_at before update on public.project_integrations for each row execute function app_private.set_updated_at();
