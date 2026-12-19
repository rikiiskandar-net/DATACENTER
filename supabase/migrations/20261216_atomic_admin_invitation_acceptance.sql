-- Atomically accept an administrator invitation, activate the profile, assign the fixed Admin role,
-- and append the audit event. The function is callable only by the trusted server service role.
create or replace function public.accept_admin_invitation(
  p_invitation_id uuid,
  p_user_id uuid,
  p_email text,
  p_token_hash text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invitation public.admin_invitations%rowtype;
  v_auth_email text;
  v_email_confirmed_at timestamptz;
  v_role_code text;
begin
  select * into v_invitation from public.admin_invitations
   where id = p_invitation_id for update;

  if not found
     or v_invitation.status <> 'pending'
     or v_invitation.expires_at <= pg_catalog.now()
     or v_invitation.email <> pg_catalog.lower(pg_catalog.btrim(p_email))
     or v_invitation.token_hash <> p_token_hash then
    return false;
  end if;

  select email, email_confirmed_at into v_auth_email, v_email_confirmed_at
    from auth.users where id = p_user_id;

  if not found or v_auth_email is null or v_email_confirmed_at is null
     or pg_catalog.lower(v_auth_email) <> v_invitation.email then
    return false;
  end if;

  select code into v_role_code from public.roles where id = v_invitation.intended_role_id;
  if v_role_code is distinct from 'admin' then return false; end if;

  if exists (
    select 1 from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    where ur.user_id = p_user_id and r.code = 'super_admin'
  ) then return false; end if;

  update public.user_profiles set email = v_invitation.email, account_status = 'active'
   where id = p_user_id and account_status = 'pending';
  if not found then return false; end if;

  insert into public.user_roles (user_id, role_id, assigned_by)
  values (p_user_id, v_invitation.intended_role_id, v_invitation.invited_by)
  on conflict (user_id, role_id) do nothing;

  update public.admin_invitations
   set status = 'accepted', accepted_by = p_user_id, accepted_at = pg_catalog.now()
   where id = v_invitation.id;

  insert into public.audit_logs (actor_id, actor_email, action, resource_type, resource_id, outcome, metadata)
  values (p_user_id, v_invitation.email, 'admin.invitation.accepted', 'admin_invitation',
          v_invitation.id::text, 'success', pg_catalog.jsonb_build_object('role', 'admin'));

  return true;
end;
$$;

revoke all on function public.accept_admin_invitation(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.accept_admin_invitation(uuid, uuid, text, text) to service_role;
