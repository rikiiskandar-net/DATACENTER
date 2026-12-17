insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
join public.permissions p on p.code = 'system.read'
where r.name = 'Super Admin'
on conflict do nothing;
