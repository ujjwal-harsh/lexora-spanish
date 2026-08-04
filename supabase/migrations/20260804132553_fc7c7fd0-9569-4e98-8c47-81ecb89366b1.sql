CREATE OR REPLACE FUNCTION public.tg_words_create_cards()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  INSERT INTO public.cards(user_id, word_id, direction)
  SELECT p.id, NEW.id, 'es_en'::card_direction
  FROM public.profiles p
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END; $function$;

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
  SELECT NEW.id, w.id, 'es_en'::card_direction
  FROM public.words w
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END; $function$;