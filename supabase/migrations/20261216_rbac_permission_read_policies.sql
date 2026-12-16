-- Allow authenticated users to read only permission grants attached to their own roles.
GRANT SELECT ON TABLE public.role_permissions TO authenticated;
GRANT SELECT ON TABLE public.permissions TO authenticated;

CREATE POLICY "Users can read permissions granted to their roles"
ON public.role_permissions
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.user_roles AS assigned_role
    WHERE assigned_role.role_id = role_permissions.role_id
      AND assigned_role.user_id = (SELECT auth.uid())
  )
);

CREATE POLICY "Users can read permission definitions granted to their roles"
ON public.permissions
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.role_permissions AS granted_permission
    JOIN public.user_roles AS assigned_role
      ON assigned_role.role_id = granted_permission.role_id
    WHERE granted_permission.permission_id = permissions.id
      AND assigned_role.user_id = (SELECT auth.uid())
  )
);
