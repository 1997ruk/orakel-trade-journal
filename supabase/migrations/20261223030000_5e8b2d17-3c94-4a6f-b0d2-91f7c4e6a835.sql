-- Premium tools paid by Mobile Money. The customer sends the money to one of the numbers below,
-- then reports the transaction; an administrator checks it and opens the access.
--
-- Nothing is locked until an active number exists in payment_accounts.
-- Clients only read these tables: every change goes through the functions at the end, which
-- decide the amount, the status and the dates themselves.

-- People who check payments. They also use the premium tools without paying.
CREATE TABLE public.admins (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE
);

-- A single row
CREATE TABLE public.billing_settings (
  id BOOLEAN PRIMARY KEY DEFAULT true CHECK (id),
  price NUMERIC NOT NULL DEFAULT 5 CHECK (price > 0),
  currency TEXT NOT NULL DEFAULT 'USD' CHECK (currency IN ('USD', 'CDF')),
  days INTEGER NOT NULL DEFAULT 30 CHECK (days BETWEEN 1 AND 3660),
  tools TEXT[] NOT NULL DEFAULT '{market,stats,pdf}' CHECK (tools <@ '{market,stats,pdf,backtest}')
);
INSERT INTO public.billing_settings DEFAULT VALUES;

CREATE TABLE public.payment_accounts (
  operator TEXT PRIMARY KEY CHECK (operator IN ('M-Pesa', 'Airtel Money', 'Orange Money')),
  phone TEXT NOT NULL CHECK (phone ~ '^\+?[0-9]{9,15}$'),
  holder TEXT NOT NULL CHECK (length(btrim(holder)) BETWEEN 2 AND 80),
  active BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  operator TEXT NOT NULL,
  phone TEXT NOT NULL,
  reference TEXT NOT NULL,
  amount NUMERIC NOT NULL,
  currency TEXT NOT NULL,
  days INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_at TIMESTAMPTZ,
  reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);
CREATE INDEX payments_user_id_idx ON public.payments (user_id, created_at DESC);
-- One transaction pays once, whoever reports it
CREATE UNIQUE INDEX payments_reference_idx ON public.payments (operator, reference) WHERE status <> 'rejected';

CREATE TABLE public.subscriptions (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL
);

-- --- Who reads what ---

CREATE FUNCTION public.is_admin() RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.admins WHERE user_id = auth.uid());
$$;

ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.billing_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.admins, public.billing_settings, public.payment_accounts, public.payments, public.subscriptions
  FROM anon, authenticated;
GRANT SELECT ON public.billing_settings, public.payment_accounts, public.payments, public.subscriptions TO authenticated;
GRANT UPDATE (price, days, tools) ON public.billing_settings TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.payment_accounts TO authenticated;

CREATE POLICY "Signed-in users read the price" ON public.billing_settings FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins change the price" ON public.billing_settings FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Signed-in users read active numbers" ON public.payment_accounts FOR SELECT TO authenticated
  USING (active OR public.is_admin());
CREATE POLICY "Admins manage numbers" ON public.payment_accounts FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Users read own payments" ON public.payments FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users read own subscription" ON public.subscriptions FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- --- What the app calls ---

CREATE FUNCTION public.get_my_access() RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT jsonb_build_object(
    'enabled', EXISTS (SELECT 1 FROM public.payment_accounts WHERE active),
    'is_admin', public.is_admin(),
    'expires_at', (SELECT expires_at FROM public.subscriptions WHERE user_id = auth.uid()),
    'price', s.price, 'currency', s.currency, 'days', s.days, 'tools', s.tools
  ) FROM public.billing_settings s;
$$;

CREATE FUNCTION public.submit_payment(p_operator TEXT, p_phone TEXT, p_reference TEXT) RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_user UUID := auth.uid();
  v_phone TEXT := regexp_replace(p_phone, '[\s.()-]', '', 'g');
  v_reference TEXT := upper(regexp_replace(p_reference, '\s', '', 'g'));
  v_id UUID;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'not_signed_in'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.payment_accounts WHERE operator = p_operator AND active) THEN
    RAISE EXCEPTION 'unknown_operator';
  END IF;
  IF v_phone !~ '^\+?[0-9]{9,15}$' THEN RAISE EXCEPTION 'invalid_phone'; END IF;
  IF v_reference !~ '^[A-Z0-9._/-]{4,40}$' THEN RAISE EXCEPTION 'invalid_reference'; END IF;
  -- One at a time for each user, so that the count below holds
  PERFORM pg_advisory_xact_lock(hashtextextended(v_user::text, 0));
  IF (SELECT count(*) FROM public.payments WHERE user_id = v_user AND status = 'pending') >= 3 THEN
    RAISE EXCEPTION 'too_many_pending';
  END IF;

  INSERT INTO public.payments (user_id, operator, phone, reference, amount, currency, days)
  SELECT v_user, p_operator, v_phone, v_reference, price, currency, days FROM public.billing_settings
  RETURNING id INTO v_id;
  RETURN v_id;
EXCEPTION WHEN unique_violation THEN
  RAISE EXCEPTION 'reference_already_used';
END;
$$;

CREATE FUNCTION public.list_payments() RETURNS TABLE (
  id UUID, email TEXT, operator TEXT, phone TEXT, reference TEXT, amount NUMERIC, currency TEXT, days INTEGER,
  status TEXT, note TEXT, created_at TIMESTAMPTZ, reviewed_at TIMESTAMPTZ
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501'; END IF;
  RETURN QUERY
    SELECT p.id, u.email::text, p.operator, p.phone, p.reference, p.amount, p.currency, p.days,
           p.status, p.note, p.created_at, p.reviewed_at
    FROM public.payments p JOIN auth.users u ON u.id = p.user_id
    ORDER BY (p.status = 'pending') DESC, p.created_at DESC
    LIMIT 200;
END;
$$;

CREATE FUNCTION public.review_payment(p_id UUID, p_approve BOOLEAN, p_note TEXT DEFAULT NULL) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_payment public.payments;
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501'; END IF;
  -- Only one review can change a pending payment: a double click never gives two periods
  UPDATE public.payments
  SET status = CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END,
      note = nullif(left(btrim(p_note), 300), ''), reviewed_at = now(), reviewed_by = auth.uid()
  WHERE id = p_id AND status = 'pending'
  RETURNING * INTO v_payment;
  IF NOT FOUND THEN RAISE EXCEPTION 'already_reviewed'; END IF;

  IF p_approve THEN
    -- Paying early adds to the time left
    INSERT INTO public.subscriptions AS s (user_id, expires_at)
    VALUES (v_payment.user_id, now() + make_interval(days => v_payment.days))
    ON CONFLICT (user_id) DO UPDATE
      SET expires_at = greatest(s.expires_at, now()) + make_interval(days => v_payment.days);
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.is_admin(), public.get_my_access(), public.submit_payment(TEXT, TEXT, TEXT),
  public.list_payments(), public.review_payment(UUID, BOOLEAN, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin(), public.get_my_access(), public.submit_payment(TEXT, TEXT, TEXT),
  public.list_payments(), public.review_payment(UUID, BOOLEAN, TEXT) TO authenticated;
