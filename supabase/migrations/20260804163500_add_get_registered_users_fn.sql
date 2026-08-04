-- RPC function to allow listing registered user emails and profiles for admin dashboard
CREATE OR REPLACE FUNCTION public.get_registered_users()
RETURNS TABLE (
  id uuid,
  email text,
  display_name text,
  created_at timestamptz
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT 
    u.id,
    u.email,
    p.display_name,
    u.created_at
  FROM auth.users u
  LEFT JOIN public.profiles p ON p.id = u.id
  ORDER BY u.created_at DESC;
$$;

GRANT EXECUTE ON FUNCTION public.get_registered_users() TO authenticated;

-- Allow signed-in users to assign themselves the admin role
DROP POLICY IF EXISTS "Users insert own roles" ON public.user_roles;
CREATE POLICY "Users insert own roles"
ON public.user_roles FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);
