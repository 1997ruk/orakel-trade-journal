-- Admin area: overview of the business, list of accounts, and manual changes to an access.
-- Like the others, these functions refuse everyone but administrators.

-- Same as before, plus the number of payments waiting for the administrator
CREATE OR REPLACE FUNCTION public.get_my_access() RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT jsonb_build_object(
    'enabled', EXISTS (SELECT 1 FROM public.payment_accounts WHERE active),
    'is_admin', public.is_admin(),
    'expires_at', (SELECT expires_at FROM public.subscriptions WHERE user_id = auth.uid()),
    'price', s.price, 'currency', s.currency, 'days', s.days, 'tools', s.tools,
    'pending', CASE WHEN public.is_admin() THEN (SELECT count(*) FROM public.payments WHERE status = 'pending') ELSE 0 END
  ) FROM public.billing_settings s;
$$;

-- Months follow the clock of the administrator, given by p_timezone
CREATE FUNCTION public.billing_overview(p_timezone TEXT DEFAULT 'UTC') RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_currency TEXT := (SELECT currency FROM public.billing_settings);
  v_month TIMESTAMP := date_trunc('month', now() AT TIME ZONE p_timezone);
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501'; END IF;
  RETURN jsonb_build_object(
    'accounts', (SELECT count(*) FROM auth.users),
    'active', (SELECT count(*) FROM public.subscriptions WHERE expires_at > now()),
    'expiring', (SELECT count(*) FROM public.subscriptions WHERE expires_at > now() AND expires_at <= now() + interval '7 days'),
    'pending', (SELECT count(*) FROM public.payments WHERE status = 'pending'),
    'currency', v_currency,
    'months', (
      SELECT jsonb_agg(jsonb_build_object('month', to_char(m, 'YYYY-MM'), 'amount', coalesce(p.amount, 0), 'payments', coalesce(p.payments, 0)) ORDER BY m)
      FROM generate_series(v_month - interval '5 months', v_month, interval '1 month') AS m
      LEFT JOIN (
        SELECT date_trunc('month', created_at AT TIME ZONE p_timezone) AS month, sum(amount) AS amount, count(*) AS payments
        FROM public.payments WHERE status = 'approved' AND currency = v_currency GROUP BY 1
      ) p ON p.month = m
    )
  );
END;
$$;

CREATE FUNCTION public.list_subscribers() RETURNS TABLE (
  user_id UUID, email TEXT, joined_at TIMESTAMPTZ, is_admin BOOLEAN, expires_at TIMESTAMPTZ,
  payments BIGINT, total NUMERIC
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501'; END IF;
  RETURN QUERY
    SELECT u.id, u.email::text, u.created_at, a.user_id IS NOT NULL, s.expires_at,
           coalesce(p.payments, 0), coalesce(p.total, 0)
    FROM auth.users u
    LEFT JOIN public.admins a ON a.user_id = u.id
    LEFT JOIN public.subscriptions s ON s.user_id = u.id
    LEFT JOIN (
      SELECT x.user_id, count(*) AS payments, sum(x.amount) AS total
      FROM public.payments x
      WHERE x.status = 'approved' AND x.currency = (SELECT b.currency FROM public.billing_settings b)
      GROUP BY x.user_id
    ) p ON p.user_id = u.id
    ORDER BY u.created_at DESC;
END;
$$;

CREATE FUNCTION public.extend_subscription(p_user_id UUID, p_days INTEGER) RETURNS TIMESTAMPTZ
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_expires TIMESTAMPTZ;
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501'; END IF;
  IF p_days IS NULL OR p_days NOT BETWEEN 1 AND 3660 THEN RAISE EXCEPTION 'invalid_days'; END IF;
  INSERT INTO public.subscriptions AS s (user_id, expires_at)
  VALUES (p_user_id, now() + make_interval(days => p_days))
  ON CONFLICT (user_id) DO UPDATE
    SET expires_at = greatest(s.expires_at, now()) + make_interval(days => p_days)
  RETURNING s.expires_at INTO v_expires;
  RETURN v_expires;
END;
$$;

CREATE FUNCTION public.end_subscription(p_user_id UUID) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501'; END IF;
  UPDATE public.subscriptions SET expires_at = now() WHERE user_id = p_user_id AND expires_at > now();
END;
$$;

REVOKE ALL ON FUNCTION public.billing_overview(TEXT), public.list_subscribers(),
  public.extend_subscription(UUID, INTEGER), public.end_subscription(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.billing_overview(TEXT), public.list_subscribers(),
  public.extend_subscription(UUID, INTEGER), public.end_subscription(UUID) TO authenticated;
