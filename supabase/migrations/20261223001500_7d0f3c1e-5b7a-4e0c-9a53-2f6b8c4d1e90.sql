-- Time of the trade within its day (optional). Trades of the same day need it to be ordered.
ALTER TABLE public.trades ADD COLUMN IF NOT EXISTS heure TIME;
