-- Set default daily_goal to 600 and update all existing user profiles
ALTER TABLE public.profiles
  ALTER COLUMN daily_goal SET DEFAULT 600;

UPDATE public.profiles
  SET daily_goal = 600;
