-- Hardening. Row level security already keeps each account to its own data; these are further
-- barriers in case a rule is ever missing, and limits on what one account can store.

-- Visitors who are not signed in have no business in these tables
REVOKE ALL ON public.profiles, public.trades, public.weekly_goals FROM anon;
REVOKE TRUNCATE, REFERENCES, TRIGGER ON public.profiles, public.trades, public.weekly_goals FROM authenticated;
REVOKE ALL ON FUNCTION public.handle_new_user(), public.update_updated_at_column() FROM PUBLIC, anon, authenticated;

-- Screenshots: images only, 5 MB at most. The app sends far smaller ones.
UPDATE storage.buckets
SET file_size_limit = 5242880, allowed_mime_types = '{image/webp,image/jpeg,image/png}'
WHERE id = 'trade-screenshots';

-- The app stops well before these lengths
ALTER TABLE public.trades ADD CONSTRAINT trades_reasonable_size CHECK (
  length(coalesce(note_avant, '')) <= 10000 AND length(coalesce(note_apres, '')) <= 10000
  AND length(actif) <= 50 AND length(setup) <= 50 AND length(emotion) <= 50
  AND length(coalesce(image_url, '')) <= 300
  AND cardinality(coalesce(tags, '{}')) <= 50 AND length(array_to_string(coalesce(tags, '{}'), '')) <= 2500
);

-- The journal of an account is read by user, in the order of the ids
CREATE INDEX IF NOT EXISTS trades_user_id_idx ON public.trades (user_id, id);

CREATE FUNCTION public.limit_trades() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF (SELECT count(*) FROM public.trades WHERE user_id = NEW.user_id) >= 20000 THEN
    RAISE EXCEPTION 'too_many_trades';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.limit_trades() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER limit_trades BEFORE INSERT ON public.trades FOR EACH ROW EXECUTE FUNCTION public.limit_trades();
