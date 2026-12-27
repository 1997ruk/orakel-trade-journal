-- Lets a signed-in user delete their own account, as Google Play requires. Everything linked to
-- the account goes with it: profile, trades, goals, payments, subscription.
--
-- Screenshots are files: only the storage service can delete them, so the app does it. This
-- function refuses to run while some are left, which also means that nothing is deleted when
-- the account cannot be.
CREATE FUNCTION public.delete_my_account() RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_user UUID := auth.uid();
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'not_signed_in'; END IF;
  -- Without its administrator, nobody could check payments any more
  IF public.is_admin() THEN RAISE EXCEPTION 'admin_account'; END IF;
  IF EXISTS (
    SELECT 1 FROM storage.objects
    WHERE bucket_id = 'trade-screenshots' AND split_part(name, '/', 1) = v_user::text
  ) THEN RAISE EXCEPTION 'screenshots_left'; END IF;
  DELETE FROM auth.users WHERE id = v_user;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_my_account() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_my_account() TO authenticated;
