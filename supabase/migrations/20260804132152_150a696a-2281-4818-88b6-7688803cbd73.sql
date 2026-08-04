-- Shared read of the dictionary
DROP POLICY IF EXISTS "Own or admin words read" ON public.words;
CREATE POLICY "All signed in members read words"
ON public.words FOR SELECT TO authenticated
USING (true);

-- Ensure card uniqueness for ON CONFLICT
CREATE UNIQUE INDEX IF NOT EXISTS cards_user_word_direction_key
  ON public.cards(user_id, word_id, direction);

-- New word -> cards for every member
CREATE OR REPLACE FUNCTION public.tg_words_create_cards()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  INSERT INTO public.cards(user_id, word_id, direction)
  SELECT p.id, NEW.id, d.dir
  FROM public.profiles p
  CROSS JOIN (VALUES ('es_en'::card_direction), ('en_es'::card_direction)) AS d(dir)
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END; $function$;

-- New member -> cards for every existing word
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  INSERT INTO public.profiles (id, display_name, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
    NEW.raw_user_meta_data->>'avatar_url'
  );
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'student');
  INSERT INTO public.cards(user_id, word_id, direction)
  SELECT NEW.id, w.id, d.dir
  FROM public.words w
  CROSS JOIN (VALUES ('es_en'::card_direction), ('en_es'::card_direction)) AS d(dir)
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END; $function$;