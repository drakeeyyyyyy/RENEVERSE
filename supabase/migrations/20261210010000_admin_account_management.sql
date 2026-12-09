CREATE OR REPLACE FUNCTION public.grant_admin_role_by_email(target_email text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  target_user_id uuid;
  target_email_confirmed boolean;
BEGIN
  IF NOT (SELECT public.has_permission('users.manage')) THEN
    RAISE EXCEPTION 'Administrator access is required to grant administrator access.'
      USING ERRCODE = '42501';
  END IF;

  IF target_email IS NULL OR pg_catalog.btrim(target_email) = '' THEN
    RAISE EXCEPTION 'Enter the email address of a registered account.'
      USING ERRCODE = '22023';
  END IF;

  SELECT u.id, u.email_confirmed_at IS NOT NULL
  INTO target_user_id, target_email_confirmed
  FROM auth.users AS u
  WHERE pg_catalog.lower(u.email) = pg_catalog.lower(pg_catalog.btrim(target_email))
  LIMIT 1;

  IF target_user_id IS NULL THEN
    RAISE EXCEPTION 'No account exists for that email. The user must sign up first.'
      USING ERRCODE = 'P0002';
  END IF;

  IF NOT target_email_confirmed THEN
    RAISE EXCEPTION 'That account must confirm its email before administrator access can be granted.'
      USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.user_roles (user_id, role_id)
  VALUES (target_user_id, 'administrator')
  ON CONFLICT (user_id, role_id) DO NOTHING;

  RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION public.grant_admin_role_by_email(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.grant_admin_role_by_email(text) TO authenticated;
