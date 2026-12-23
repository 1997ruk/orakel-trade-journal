-- Weekly goals belong to an account, like trades: they are deleted with it.
-- Goals left behind by accounts deleted earlier would make the constraint fail.
DELETE FROM public.weekly_goals g
WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = g.user_id);

ALTER TABLE public.weekly_goals DROP CONSTRAINT IF EXISTS weekly_goals_user_id_fkey;
ALTER TABLE public.weekly_goals
  ADD CONSTRAINT weekly_goals_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
