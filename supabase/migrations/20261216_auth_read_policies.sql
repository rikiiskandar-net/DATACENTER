GRANT SELECT ON TABLE public.user_profiles TO authenticated;
GRANT SELECT ON TABLE public.user_roles TO authenticated;
GRANT SELECT ON TABLE public.roles TO authenticated;

CREATE POLICY "Users can read their own role assignments"
ON public.user_roles
FOR SELECT
TO authenticated
USING (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can read roles assigned to them"
ON public.roles
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.user_roles AS assigned_role
    WHERE assigned_role.role_id = roles.id
      AND assigned_role.user_id = (SELECT auth.uid())
  )
);
