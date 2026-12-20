-- Add indexes for foreign-key columns that are used by joins and parent-row
-- updates/deletes. These indexes avoid table scans as admin and project data grows.
create index if not exists admin_invitations_accepted_by_idx
  on public.admin_invitations (accepted_by);
create index if not exists admin_invitations_intended_role_id_idx
  on public.admin_invitations (intended_role_id);
create index if not exists admin_invitations_invited_by_idx
  on public.admin_invitations (invited_by);

create index if not exists document_versions_created_by_idx
  on public.document_versions (created_by);
create index if not exists managed_websites_created_by_idx
  on public.managed_websites (created_by);
create index if not exists project_document_revisions_created_by_idx
  on public.project_document_revisions (created_by);
create index if not exists project_documents_created_by_idx
  on public.project_documents (created_by);
create index if not exists project_documents_updated_by_idx
  on public.project_documents (updated_by);
create index if not exists project_environments_created_by_idx
  on public.project_environments (created_by);
create index if not exists project_integrations_created_by_idx
  on public.project_integrations (created_by);
create index if not exists projects_created_by_idx
  on public.projects (created_by);
create index if not exists system_settings_updated_by_idx
  on public.system_settings (updated_by);
create index if not exists user_roles_assigned_by_idx
  on public.user_roles (assigned_by);
