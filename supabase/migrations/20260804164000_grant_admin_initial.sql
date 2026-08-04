-- Grant admin role to existing registered users in auth.users so workspace creators have admin access
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin'::public.app_role
FROM auth.users
ON CONFLICT (user_id, role) DO NOTHING;
