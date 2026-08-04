-- Fix Critical RLS Finding: Restrict words SELECT policy
-- Allow users to read their own words, admins to read all words, or any approved/shared words.
DROP POLICY IF EXISTS "All signed in members read words" ON public.words;
DROP POLICY IF EXISTS "Own or admin words read" ON public.words;

CREATE POLICY "Own or admin or approved words read"
ON public.words FOR SELECT TO authenticated
USING (
  (auth.uid() = user_id)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR (status = 'approved'::public.word_status)
);

-- Fix Security Warning Finding: Revoke direct execution of SECURITY DEFINER functions from PUBLIC/authenticated
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, authenticated, anon;
REVOKE EXECUTE ON FUNCTION public.tg_words_create_cards() FROM PUBLIC, authenticated, anon;
