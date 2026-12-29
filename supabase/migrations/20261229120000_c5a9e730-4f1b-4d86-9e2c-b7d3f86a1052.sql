-- Admin area: who uses the app, messages from users, announcements, promo codes, and a log of
-- what the administrator changed. As before, every function refuses everyone else.

-- --- Log of the administrator's changes ---

-- Filled by the database itself. If someone ever got into the administrator's account and
-- replaced a number that receives money, it would show here.
CREATE TABLE public.admin_log (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  action TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT ''
);
ALTER TABLE public.admin_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.admin_log FROM anon, authenticated;
GRANT SELECT ON public.admin_log TO authenticated;
CREATE POLICY "Admins read the log" ON public.admin_log FOR SELECT TO authenticated USING (public.is_admin());

CREATE FUNCTION public.log_admin(p_action TEXT, p_detail TEXT) RETURNS VOID
LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  INSERT INTO public.admin_log (action, detail) VALUES (p_action, left(coalesce(p_detail, ''), 500));
$$;

CREATE FUNCTION public.log_billing_change() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT public.is_admin() THEN RETURN NULL; END IF; -- set by a migration, not by a person
  IF TG_TABLE_NAME = 'billing_settings' THEN
    PERFORM public.log_admin('price', format('%s %s pour %s jours, outils : %s', NEW.price, NEW.currency, NEW.days, array_to_string(NEW.tools, ', ')));
  ELSIF TG_OP = 'DELETE' THEN
    PERFORM public.log_admin('number', format('%s : %s supprimé', OLD.operator, OLD.phone));
  ELSE
    PERFORM public.log_admin('number', format('%s : %s (%s), %s', NEW.operator, NEW.phone, NEW.holder, CASE WHEN NEW.active THEN 'actif' ELSE 'inactif' END));
  END IF;
  RETURN NULL;
END;
$$;
CREATE TRIGGER log_price AFTER UPDATE ON public.billing_settings FOR EACH ROW EXECUTE FUNCTION public.log_billing_change();
CREATE TRIGGER log_number AFTER INSERT OR UPDATE OR DELETE ON public.payment_accounts FOR EACH ROW EXECUTE FUNCTION public.log_billing_change();

-- The same functions as before, which now also write to the log
CREATE OR REPLACE FUNCTION public.review_payment(p_id UUID, p_approve BOOLEAN, p_note TEXT DEFAULT NULL) RETURNS VOID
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
  PERFORM public.log_admin(CASE WHEN p_approve THEN 'approve' ELSE 'reject' END,
    format('%s : %s %s par %s, %s', (SELECT email FROM auth.users WHERE id = v_payment.user_id), v_payment.amount, v_payment.currency, v_payment.operator, v_payment.reference));
END;
$$;

CREATE OR REPLACE FUNCTION public.extend_subscription(p_user_id UUID, p_days INTEGER) RETURNS TIMESTAMPTZ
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
  PERFORM public.log_admin('extend', format('%s : %s jours', (SELECT email FROM auth.users WHERE id = p_user_id), p_days));
  RETURN v_expires;
END;
$$;

CREATE OR REPLACE FUNCTION public.end_subscription(p_user_id UUID) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501'; END IF;
  UPDATE public.subscriptions SET expires_at = now() WHERE user_id = p_user_id AND expires_at > now();
  IF FOUND THEN PERFORM public.log_admin('end', (SELECT email FROM auth.users WHERE id = p_user_id)); END IF;
END;
$$;

-- --- Messages between a user and the administrator ---

CREATE TABLE public.support_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  message TEXT NOT NULL CHECK (length(message) BETWEEN 5 AND 2000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  reply TEXT CHECK (length(reply) <= 2000),
  answered_at TIMESTAMPTZ,
  -- The user has seen the answer
  seen BOOLEAN NOT NULL DEFAULT false
);
CREATE INDEX support_messages_user_id_idx ON public.support_messages (user_id, created_at DESC);
ALTER TABLE public.support_messages ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.support_messages FROM anon, authenticated;
GRANT SELECT ON public.support_messages TO authenticated;
CREATE POLICY "Users read own messages" ON public.support_messages FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE FUNCTION public.send_support_message(p_message TEXT) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_user UUID := auth.uid();
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'not_signed_in'; END IF;
  IF length(btrim(coalesce(p_message, ''))) NOT BETWEEN 5 AND 2000 THEN RAISE EXCEPTION 'invalid_message'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(v_user::text, 1));
  IF (SELECT count(*) FROM public.support_messages WHERE user_id = v_user AND created_at > now() - interval '1 day') >= 5 THEN
    RAISE EXCEPTION 'too_many_messages';
  END IF;
  INSERT INTO public.support_messages (user_id, message) VALUES (v_user, btrim(p_message));
END;
$$;

CREATE FUNCTION public.mark_replies_seen() RETURNS VOID
LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  UPDATE public.support_messages SET seen = true WHERE user_id = auth.uid() AND answered_at IS NOT NULL AND NOT seen;
$$;

CREATE FUNCTION public.list_support_messages() RETURNS TABLE (
  id UUID, email TEXT, message TEXT, created_at TIMESTAMPTZ, reply TEXT, answered_at TIMESTAMPTZ
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501'; END IF;
  RETURN QUERY
    SELECT m.id, u.email::text, m.message, m.created_at, m.reply, m.answered_at
    FROM public.support_messages m JOIN auth.users u ON u.id = m.user_id
    ORDER BY (m.answered_at IS NULL) DESC, m.created_at DESC
    LIMIT 200;
END;
$$;

-- Without a reply, the message is only put away
CREATE FUNCTION public.answer_support_message(p_id UUID, p_reply TEXT DEFAULT NULL) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_reply TEXT := nullif(left(btrim(p_reply), 2000), '');
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501'; END IF;
  UPDATE public.support_messages SET reply = v_reply, answered_at = now(), seen = (v_reply IS NULL) WHERE id = p_id;
END;
$$;

-- --- Announcements shown to every signed-in user ---

CREATE TABLE public.announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL CHECK (length(btrim(title)) BETWEEN 3 AND 80),
  body TEXT NOT NULL DEFAULT '' CHECK (length(body) <= 500),
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.announcements FROM anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.announcements TO authenticated;
GRANT UPDATE (active) ON public.announcements TO authenticated;
CREATE POLICY "Signed-in users read active announcements" ON public.announcements FOR SELECT TO authenticated USING (active OR public.is_admin());
CREATE POLICY "Admins publish announcements" ON public.announcements FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY "Admins hide announcements" ON public.announcements FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admins delete announcements" ON public.announcements FOR DELETE TO authenticated USING (public.is_admin());

-- --- Promo codes: free days of Premium ---

CREATE TABLE public.promo_codes (
  code TEXT PRIMARY KEY CHECK (code ~ '^[A-Z0-9]{4,20}$'),
  days INTEGER NOT NULL CHECK (days BETWEEN 1 AND 366),
  max_uses INTEGER NOT NULL CHECK (max_uses BETWEEN 1 AND 10000),
  uses INTEGER NOT NULL DEFAULT 0,
  expires_at DATE,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE public.promo_redemptions (
  code TEXT NOT NULL REFERENCES public.promo_codes(code) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (code, user_id)
);
-- Wrong codes typed, so that nobody can try them all
CREATE TABLE public.promo_attempts (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX promo_attempts_user_id_idx ON public.promo_attempts (user_id, created_at);
ALTER TABLE public.promo_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.promo_redemptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.promo_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.promo_codes, public.promo_redemptions, public.promo_attempts FROM anon, authenticated;
GRANT SELECT ON public.promo_codes TO authenticated;
GRANT INSERT (code, days, max_uses, expires_at), UPDATE (active) ON public.promo_codes TO authenticated;
CREATE POLICY "Admins read codes" ON public.promo_codes FOR SELECT TO authenticated USING (public.is_admin());
CREATE POLICY "Admins create codes" ON public.promo_codes FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY "Admins stop codes" ON public.promo_codes FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Says how it went instead of failing: a failure would also undo the count of wrong codes
CREATE FUNCTION public.redeem_promo_code(p_code TEXT) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_user UUID := auth.uid();
  v_code public.promo_codes;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'not_signed_in'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(v_user::text, 2));
  IF (SELECT count(*) FROM public.promo_attempts WHERE user_id = v_user AND created_at > now() - interval '1 hour') >= 8 THEN
    RETURN jsonb_build_object('result', 'too_many_attempts');
  END IF;

  SELECT * INTO v_code FROM public.promo_codes
  WHERE code = upper(regexp_replace(coalesce(p_code, ''), '\s', '', 'g')) FOR UPDATE;
  IF NOT FOUND OR NOT v_code.active OR v_code.expires_at < current_date THEN
    INSERT INTO public.promo_attempts (user_id) VALUES (v_user);
    RETURN jsonb_build_object('result', 'unknown_code');
  END IF;
  IF EXISTS (SELECT 1 FROM public.promo_redemptions WHERE code = v_code.code AND user_id = v_user) THEN
    RETURN jsonb_build_object('result', 'already_used');
  END IF;
  IF v_code.uses >= v_code.max_uses THEN RETURN jsonb_build_object('result', 'used_up'); END IF;

  INSERT INTO public.promo_redemptions (code, user_id) VALUES (v_code.code, v_user);
  UPDATE public.promo_codes SET uses = uses + 1 WHERE code = v_code.code;
  INSERT INTO public.subscriptions AS s (user_id, expires_at)
  VALUES (v_user, now() + make_interval(days => v_code.days))
  ON CONFLICT (user_id) DO UPDATE
    SET expires_at = greatest(s.expires_at, now()) + make_interval(days => v_code.days);
  RETURN jsonb_build_object('result', 'ok', 'days', v_code.days);
END;
$$;

-- --- What the administrator sees ---

-- Same as before, plus how much each account uses the app. Never what is in a journal.
DROP FUNCTION public.list_subscribers();
CREATE FUNCTION public.list_subscribers() RETURNS TABLE (
  user_id UUID, email TEXT, joined_at TIMESTAMPTZ, is_admin BOOLEAN, expires_at TIMESTAMPTZ,
  payments BIGINT, total NUMERIC, confirmed BOOLEAN, last_seen_at TIMESTAMPTZ, trades BIGINT
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501'; END IF;
  RETURN QUERY
    SELECT u.id, u.email::text, u.created_at, a.user_id IS NOT NULL, s.expires_at,
           coalesce(p.payments, 0), coalesce(p.total, 0),
           u.email_confirmed_at IS NOT NULL, greatest(u.last_sign_in_at, t.last_trade_at), coalesce(t.trades, 0)
    FROM auth.users u
    LEFT JOIN public.admins a ON a.user_id = u.id
    LEFT JOIN public.subscriptions s ON s.user_id = u.id
    LEFT JOIN (
      SELECT x.user_id, count(*) AS payments, sum(x.amount) AS total
      FROM public.payments x
      WHERE x.status = 'approved' AND x.currency = (SELECT b.currency FROM public.billing_settings b)
      GROUP BY x.user_id
    ) p ON p.user_id = u.id
    LEFT JOIN (
      SELECT x.user_id, count(*) AS trades, max(x.created_at) AS last_trade_at FROM public.trades x GROUP BY x.user_id
    ) t ON t.user_id = u.id
    ORDER BY u.created_at DESC;
END;
$$;
REVOKE ALL ON FUNCTION public.list_subscribers() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_subscribers() TO authenticated;

CREATE OR REPLACE FUNCTION public.billing_overview(p_timezone TEXT DEFAULT 'UTC') RETURNS JSONB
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
    'messages', (SELECT count(*) FROM public.support_messages WHERE answered_at IS NULL),
    'joined', (SELECT count(*) FROM auth.users WHERE created_at > now() - interval '30 days'),
    'unconfirmed', (SELECT count(*) FROM auth.users WHERE email_confirmed_at IS NULL),
    'users', (
      SELECT count(*) FROM auth.users u
      WHERE u.last_sign_in_at > now() - interval '7 days'
         OR EXISTS (SELECT 1 FROM public.trades t WHERE t.user_id = u.id AND t.created_at > now() - interval '7 days')
    ),
    'trades', (SELECT count(*) FROM public.trades),
    'trades_week', (SELECT count(*) FROM public.trades WHERE created_at > now() - interval '7 days'),
    'currency', v_currency,
    'months', (
      SELECT jsonb_agg(jsonb_build_object(
        'month', to_char(m, 'YYYY-MM'), 'amount', coalesce(p.amount, 0), 'payments', coalesce(p.payments, 0), 'accounts', coalesce(a.accounts, 0)
      ) ORDER BY m)
      FROM generate_series(v_month - interval '5 months', v_month, interval '1 month') AS m
      LEFT JOIN (
        SELECT date_trunc('month', created_at AT TIME ZONE p_timezone) AS month, sum(amount) AS amount, count(*) AS payments
        FROM public.payments WHERE status = 'approved' AND currency = v_currency GROUP BY 1
      ) p ON p.month = m
      LEFT JOIN (
        SELECT date_trunc('month', created_at AT TIME ZONE p_timezone) AS month, count(*) AS accounts FROM auth.users GROUP BY 1
      ) a ON a.month = m
    )
  );
END;
$$;

-- Same as before, plus the number of messages waiting for the administrator
CREATE OR REPLACE FUNCTION public.get_my_access() RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT jsonb_build_object(
    'enabled', EXISTS (SELECT 1 FROM public.payment_accounts WHERE active),
    'is_admin', public.is_admin(),
    'expires_at', (SELECT expires_at FROM public.subscriptions WHERE user_id = auth.uid()),
    'price', s.price, 'currency', s.currency, 'days', s.days, 'tools', s.tools,
    'pending', CASE WHEN public.is_admin() THEN (SELECT count(*) FROM public.payments WHERE status = 'pending') ELSE 0 END,
    'messages', CASE WHEN public.is_admin() THEN (SELECT count(*) FROM public.support_messages WHERE answered_at IS NULL) ELSE 0 END
  ) FROM public.billing_settings s;
$$;

REVOKE ALL ON FUNCTION public.log_admin(TEXT, TEXT), public.log_billing_change() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.send_support_message(TEXT), public.mark_replies_seen(), public.list_support_messages(),
  public.answer_support_message(UUID, TEXT), public.redeem_promo_code(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.send_support_message(TEXT), public.mark_replies_seen(), public.list_support_messages(),
  public.answer_support_message(UUID, TEXT), public.redeem_promo_code(TEXT) TO authenticated;
