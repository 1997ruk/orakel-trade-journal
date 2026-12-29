-- Premium paid online on the site, by Mobile Money or card, through MaishaPay.
--
-- One row for each attempt. Only the `maishapay` function writes and reads here: it asks
-- MaishaPay whether an attempt was paid, then calls complete_online_payment.
CREATE TABLE public.online_payments (
  -- Also the reference given to MaishaPay
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  method TEXT NOT NULL CHECK (method IN ('MPESA', 'AIRTEL', 'ORANGE', 'VISA', 'MASTERCARD')),
  -- Mobile Money number that pays; nothing is kept for cards
  phone TEXT NOT NULL DEFAULT '',
  amount NUMERIC NOT NULL,
  currency TEXT NOT NULL,
  days INTEGER NOT NULL,
  -- Made with MaishaPay's test keys: no money moves, and no access is opened
  test BOOLEAN NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'failed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  checked_at TIMESTAMPTZ
);
CREATE INDEX online_payments_user_id_idx ON public.online_payments (user_id, created_at DESC);
ALTER TABLE public.online_payments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.online_payments FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.online_payments TO service_role;

-- Opens the access for an attempt that MaishaPay says is paid. Calling it again gives nothing
-- more. An attempt first seen as failed can still be paid: customers sometimes confirm late.
CREATE FUNCTION public.complete_online_payment(p_id UUID) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_attempt public.online_payments;
BEGIN
  UPDATE public.online_payments SET status = 'paid' WHERE id = p_id AND status <> 'paid'
  RETURNING * INTO v_attempt;
  IF NOT FOUND OR v_attempt.test THEN RETURN; END IF;

  -- Kept with the other sales, already approved, for the administrator
  INSERT INTO public.payments (user_id, operator, phone, reference, amount, currency, days, status, reviewed_at, notified_at)
  VALUES (
    v_attempt.user_id,
    CASE v_attempt.method
      WHEN 'MPESA' THEN 'M-Pesa' WHEN 'AIRTEL' THEN 'Airtel Money' WHEN 'ORANGE' THEN 'Orange Money'
      WHEN 'VISA' THEN 'Visa' ELSE 'Mastercard'
    END || ' en ligne',
    v_attempt.phone, v_attempt.id::text, v_attempt.amount, v_attempt.currency, v_attempt.days, 'approved', now(), now()
  );
  INSERT INTO public.subscriptions AS s (user_id, expires_at)
  VALUES (v_attempt.user_id, now() + make_interval(days => v_attempt.days))
  ON CONFLICT (user_id) DO UPDATE
    SET expires_at = greatest(s.expires_at, now()) + make_interval(days => v_attempt.days);
END;
$$;
REVOKE ALL ON FUNCTION public.complete_online_payment(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_online_payment(UUID) TO service_role;
