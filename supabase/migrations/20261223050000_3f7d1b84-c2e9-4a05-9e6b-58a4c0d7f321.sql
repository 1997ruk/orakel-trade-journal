-- One administrator, and no more: adding a second one fails, whoever tries.
CREATE UNIQUE INDEX admins_only_one ON public.admins ((true));

-- When the administrator was told about a payment. Set by the notify-payment function.
ALTER TABLE public.payments ADD COLUMN notified_at TIMESTAMPTZ;
