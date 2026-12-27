-- Premium paid through Google Play, in the Android app. The verify-play-purchase function calls
-- this once Google has confirmed the purchase; nobody else can.
--
-- The sale is kept with the others, as already approved, so that the administrator sees it. Its
-- reference is unique: reporting the same purchase again gives nothing more.
CREATE FUNCTION public.record_play_purchase(p_user_id UUID, p_reference TEXT) RETURNS TIMESTAMPTZ
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_days INTEGER;
BEGIN
  INSERT INTO public.payments (user_id, operator, phone, reference, amount, currency, days, status, reviewed_at, notified_at)
  SELECT p_user_id, 'Google Play', '', p_reference, price, currency, days, 'approved', now(), now()
  FROM public.billing_settings
  ON CONFLICT DO NOTHING
  RETURNING days INTO v_days;

  IF v_days IS NOT NULL THEN
    INSERT INTO public.subscriptions AS s (user_id, expires_at)
    VALUES (p_user_id, now() + make_interval(days => v_days))
    ON CONFLICT (user_id) DO UPDATE
      SET expires_at = greatest(s.expires_at, now()) + make_interval(days => v_days);
  END IF;
  RETURN (SELECT expires_at FROM public.subscriptions WHERE user_id = p_user_id);
END;
$$;
REVOKE ALL ON FUNCTION public.record_play_purchase(UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_play_purchase(UUID, TEXT) TO service_role;
