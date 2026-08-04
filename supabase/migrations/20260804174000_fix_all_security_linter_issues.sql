-- Comprehensive Security & RLS Migration fixing all 5 Linter Findings

-- 1. Restrict public.words SELECT policy
DROP POLICY IF EXISTS "All signed in members read words" ON public.words;
DROP POLICY IF EXISTS "Own or admin words read" ON public.words;
DROP POLICY IF EXISTS "Own or admin or approved words read" ON public.words;

CREATE POLICY "Own or admin or approved words read"
ON public.words FOR SELECT TO authenticated
USING (
  (auth.uid() = user_id)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR (status = 'approved'::public.word_status)
);

-- 2. Restrict user_roles INSERT/DELETE policy to Admins only
DROP POLICY IF EXISTS "Users insert own roles" ON public.user_roles;
DROP POLICY IF EXISTS "Users write own roles" ON public.user_roles;
DROP POLICY IF EXISTS "Admins insert user roles" ON public.user_roles;
DROP POLICY IF EXISTS "Admins delete user roles" ON public.user_roles;

CREATE POLICY "Admins insert user roles"
ON public.user_roles FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY "Admins delete user roles"
ON public.user_roles FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role));

-- 3. Add internal Admin role check to SECURITY DEFINER functions get_registered_users & get_admin_users
CREATE OR REPLACE FUNCTION public.get_registered_users()
RETURNS TABLE (
  id uuid,
  email text,
  display_name text,
  is_admin boolean,
  created_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Access denied. Workspace admins only.';
  END IF;

  RETURN QUERY
  SELECT 
    u.id,
    u.email,
    p.display_name,
    EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = u.id AND ur.role = 'admin'::public.app_role) AS is_admin,
    u.created_at
  FROM auth.users u
  LEFT JOIN public.profiles p ON p.id = u.id
  ORDER BY u.created_at DESC;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_admin_users()
RETURNS TABLE (
  id uuid,
  email text,
  display_name text,
  role public.app_role,
  created_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Access denied. Workspace admins only.';
  END IF;

  RETURN QUERY
  SELECT 
    u.id,
    u.email,
    p.display_name,
    ur.role,
    u.created_at
  FROM public.user_roles ur
  JOIN auth.users u ON u.id = ur.user_id
  LEFT JOIN public.profiles p ON p.id = u.id
  WHERE ur.role = 'admin'::public.app_role
  ORDER BY u.created_at DESC;
END;
$$;

-- Grant EXECUTE to authenticated users (internal admin check handles authorization inside)
GRANT EXECUTE ON FUNCTION public.get_registered_users() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_admin_users() TO authenticated;

-- 4. Revoke direct EXECUTE on internal trigger functions
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, authenticated, anon;
REVOKE EXECUTE ON FUNCTION public.tg_words_create_cards() FROM PUBLIC, authenticated, anon;
REVOKE EXECUTE ON FUNCTION public.tg_set_updated_at() FROM PUBLIC, authenticated, anon;
