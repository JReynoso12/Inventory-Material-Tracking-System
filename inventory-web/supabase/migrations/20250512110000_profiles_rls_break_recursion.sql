-- Policies on `profiles` must not subquery `profiles` directly (Postgres RLS → infinite recursion).
-- Helpers read `profiles` with RLS disabled inside a locked-down SECURITY DEFINER function.

CREATE OR REPLACE FUNCTION public.profile_role_for(check_uid uuid)
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
  SELECT role FROM public.profiles WHERE id = check_uid LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_profile_admin(check_uid uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = check_uid AND role = 'admin'
  );
$$;

REVOKE ALL ON FUNCTION public.profile_role_for(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_profile_admin(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.profile_role_for(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_profile_admin(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.profile_role_for(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.is_profile_admin(uuid) TO service_role;

DROP POLICY IF EXISTS "profiles_select_own_or_admin" ON public.profiles;
DROP POLICY IF EXISTS "profiles_update_own_non_role" ON public.profiles;
DROP POLICY IF EXISTS "profiles_admin_update" ON public.profiles;

CREATE POLICY "profiles_select_own_or_admin"
  ON public.profiles FOR SELECT TO authenticated
  USING (
    id = (SELECT auth.uid())
    OR public.is_profile_admin((SELECT auth.uid()))
  );

CREATE POLICY "profiles_update_own_non_role"
  ON public.profiles FOR UPDATE TO authenticated
  USING (id = (SELECT auth.uid()))
  WITH CHECK (
    id = (SELECT auth.uid())
    AND role = public.profile_role_for((SELECT auth.uid()))
  );

CREATE POLICY "profiles_admin_update"
  ON public.profiles FOR UPDATE TO authenticated
  USING (public.is_profile_admin((SELECT auth.uid())))
  WITH CHECK (true);
