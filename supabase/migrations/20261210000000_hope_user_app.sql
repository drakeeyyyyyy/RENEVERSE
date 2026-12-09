CREATE TABLE public.profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL CHECK (char_length(btrim(full_name)) BETWEEN 1 AND 120),
  department text CHECK (department IS NULL OR char_length(department) <= 120),
  avatar_url text CHECK (
    avatar_url IS NULL OR
    (char_length(avatar_url) <= 2048 AND avatar_url ~ '^https://')
  ),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.roles (
  role_id text PRIMARY KEY CHECK (role_id ~ '^[a-z][a-z0-9_-]{1,39}$'),
  name text NOT NULL UNIQUE,
  description text NOT NULL DEFAULT ''
);

CREATE TABLE public.permissions (
  permission_code text PRIMARY KEY
    CHECK (permission_code ~ '^[a-z][a-z0-9_.-]{1,79}$'),
  description text NOT NULL
);

CREATE TABLE public.user_roles (
  user_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  role_id text NOT NULL REFERENCES public.roles(role_id) ON DELETE RESTRICT,
  assigned_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, role_id)
);

CREATE TABLE public.role_permissions (
  role_id text NOT NULL REFERENCES public.roles(role_id) ON DELETE CASCADE,
  permission_code text NOT NULL REFERENCES public.permissions(permission_code) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_code)
);

CREATE TABLE public.user_settings (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  theme text NOT NULL DEFAULT 'system'
    CHECK (theme IN ('light', 'dark', 'system')),
  locale text NOT NULL DEFAULT 'en'
    CHECK (locale ~ '^[A-Za-z]{2,3}([_-][A-Za-z0-9]{2,8})*$'),
  time_zone text NOT NULL DEFAULT 'UTC'
    CHECK (char_length(time_zone) BETWEEN 1 AND 64),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.notifications (
  notification_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  notification_type text NOT NULL
    CHECK (notification_type IN ('info', 'success', 'warning', 'error', 'security')),
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 160),
  body text CHECK (body IS NULL OR char_length(body) <= 4000),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz
);

CREATE TABLE public.activity_events (
  activity_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  action text NOT NULL
    CHECK (action IN ('profile.updated', 'settings.created', 'settings.updated')),
  resource_type text NOT NULL CHECK (resource_type IN ('profile', 'settings')),
  resource_id text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(details) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX notifications_recipient_created_idx
  ON public.notifications (recipient_id, created_at DESC);
CREATE INDEX activity_events_actor_created_idx
  ON public.activity_events (actor_user_id, created_at DESC);
CREATE INDEX user_roles_role_idx
  ON public.user_roles (role_id);

INSERT INTO public.roles (role_id, name, description) VALUES
  ('administrator', 'Administrator', 'Manage users and application access'),
  ('employee', 'Employee', 'Standard Hope Inc. account')
ON CONFLICT (role_id) DO NOTHING;

INSERT INTO public.permissions (permission_code, description) VALUES
  ('users.read', 'Read user profiles'),
  ('users.manage', 'Update user profiles'),
  ('settings.manage', 'Manage settings for any user'),
  ('notifications.manage', 'Manage notifications for any user'),
  ('activity.read', 'Read activity history for any user')
ON CONFLICT (permission_code) DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_code)
SELECT 'administrator', permission_code
FROM public.permissions
ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := pg_catalog.now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_profile_for_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  supplied_name text;
BEGIN
  supplied_name := pg_catalog.left(
    pg_catalog.btrim(NEW.raw_user_meta_data ->> 'full_name'),
    120
  );

  INSERT INTO public.profiles (user_id, full_name)
  VALUES (
    NEW.id,
    COALESCE(
      NULLIF(supplied_name, ''),
      NULLIF(
        pg_catalog.left(pg_catalog.split_part(COALESCE(NEW.email, ''), '@', 1), 120),
        ''
      ),
      'New user'
    )
  )
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role_id)
  VALUES (NEW.id, 'employee')
  ON CONFLICT (user_id, role_id) DO NOTHING;

  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created_profile
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.create_profile_for_auth_user();

CREATE OR REPLACE FUNCTION public.log_profile_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.activity_events
    (actor_user_id, action, resource_type, resource_id, details)
  VALUES (
    COALESCE((SELECT auth.uid()), NEW.user_id),
    'profile.updated',
    'profile',
    NEW.user_id::text,
    pg_catalog.jsonb_build_object(
      'full_name_changed', OLD.full_name IS DISTINCT FROM NEW.full_name,
      'department_changed', OLD.department IS DISTINCT FROM NEW.department,
      'avatar_url_changed', OLD.avatar_url IS DISTINCT FROM NEW.avatar_url
    )
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER profile_update_activity
  AFTER UPDATE ON public.profiles
  FOR EACH ROW
  WHEN (
    OLD.full_name IS DISTINCT FROM NEW.full_name OR
    OLD.department IS DISTINCT FROM NEW.department OR
    OLD.avatar_url IS DISTINCT FROM NEW.avatar_url
  )
  EXECUTE FUNCTION public.log_profile_update();

CREATE OR REPLACE FUNCTION public.log_settings_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  changed_fields text[];
  event_action text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    changed_fields := ARRAY['theme', 'locale', 'time_zone'];
    event_action := 'settings.created';
  ELSE
    changed_fields := pg_catalog.array_remove(ARRAY[
      CASE WHEN OLD.theme IS DISTINCT FROM NEW.theme THEN 'theme' END,
      CASE WHEN OLD.locale IS DISTINCT FROM NEW.locale THEN 'locale' END,
      CASE WHEN OLD.time_zone IS DISTINCT FROM NEW.time_zone THEN 'time_zone' END
    ], NULL);
    event_action := 'settings.updated';
  END IF;

  IF pg_catalog.cardinality(changed_fields) > 0 THEN
    INSERT INTO public.activity_events
      (actor_user_id, action, resource_type, resource_id, details)
    VALUES (
      COALESCE((SELECT auth.uid()), NEW.user_id),
      event_action,
      'settings',
      NEW.user_id::text,
      pg_catalog.jsonb_build_object('changed_fields', pg_catalog.to_jsonb(changed_fields))
    );
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER user_settings_activity
  AFTER INSERT OR UPDATE ON public.user_settings
  FOR EACH ROW EXECUTE FUNCTION public.log_settings_change();

CREATE OR REPLACE FUNCTION public.has_permission(required_code text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles AS ur
    JOIN public.role_permissions AS rp ON rp.role_id = ur.role_id
    WHERE ur.user_id = (SELECT auth.uid())
      AND rp.permission_code = required_code
  );
$$;

CREATE OR REPLACE FUNCTION public.get_my_permissions()
RETURNS TABLE (permission_code text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT rp.permission_code
  FROM public.user_roles AS ur
  JOIN public.role_permissions AS rp ON rp.role_id = ur.role_id
  WHERE ur.user_id = (SELECT auth.uid())
  ORDER BY rp.permission_code;
$$;

REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_profile_for_auth_user() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.log_profile_update() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.log_settings_change() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.has_permission(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_my_permissions() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_permission(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_permissions() TO authenticated;

CREATE TRIGGER profiles_set_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER user_settings_set_updated_at
  BEFORE UPDATE ON public.user_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY profiles_read_self_or_admin ON public.profiles
  FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid()) OR
    (SELECT public.has_permission('users.read'))
  );
CREATE POLICY profiles_update_self_or_admin ON public.profiles
  FOR UPDATE TO authenticated
  USING (
    user_id = (SELECT auth.uid()) OR
    (SELECT public.has_permission('users.manage'))
  )
  WITH CHECK (
    user_id = (SELECT auth.uid()) OR
    (SELECT public.has_permission('users.manage'))
  );

CREATE POLICY user_settings_read_self_or_admin ON public.user_settings
  FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid()) OR
    (SELECT public.has_permission('settings.manage'))
  );
CREATE POLICY user_settings_insert_self_or_admin ON public.user_settings
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid()) OR
    (SELECT public.has_permission('settings.manage'))
  );
CREATE POLICY user_settings_update_self_or_admin ON public.user_settings
  FOR UPDATE TO authenticated
  USING (
    user_id = (SELECT auth.uid()) OR
    (SELECT public.has_permission('settings.manage'))
  )
  WITH CHECK (
    user_id = (SELECT auth.uid()) OR
    (SELECT public.has_permission('settings.manage'))
  );
CREATE POLICY user_settings_delete_self_or_admin ON public.user_settings
  FOR DELETE TO authenticated
  USING (
    user_id = (SELECT auth.uid()) OR
    (SELECT public.has_permission('settings.manage'))
  );

CREATE POLICY notifications_read_self_or_admin ON public.notifications
  FOR SELECT TO authenticated
  USING (
    recipient_id = (SELECT auth.uid()) OR
    (SELECT public.has_permission('notifications.manage'))
  );
CREATE POLICY notifications_insert_self_or_admin ON public.notifications
  FOR INSERT TO authenticated
  WITH CHECK (
    recipient_id = (SELECT auth.uid()) OR
    (SELECT public.has_permission('notifications.manage'))
  );
CREATE POLICY notifications_update_self_or_admin ON public.notifications
  FOR UPDATE TO authenticated
  USING (
    recipient_id = (SELECT auth.uid()) OR
    (SELECT public.has_permission('notifications.manage'))
  )
  WITH CHECK (
    recipient_id = (SELECT auth.uid()) OR
    (SELECT public.has_permission('notifications.manage'))
  );
CREATE POLICY notifications_delete_self_or_admin ON public.notifications
  FOR DELETE TO authenticated
  USING (
    recipient_id = (SELECT auth.uid()) OR
    (SELECT public.has_permission('notifications.manage'))
  );

CREATE POLICY activity_events_read_self_or_admin ON public.activity_events
  FOR SELECT TO authenticated
  USING (
    actor_user_id = (SELECT auth.uid()) OR
    (SELECT public.has_permission('activity.read'))
  );

GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT ON public.profiles TO authenticated;
GRANT UPDATE (full_name, department, avatar_url) ON public.profiles TO authenticated;
GRANT SELECT, DELETE ON public.user_settings TO authenticated;
GRANT INSERT (user_id, theme, locale, time_zone)
  ON public.user_settings TO authenticated;
GRANT UPDATE (user_id, theme, locale, time_zone)
  ON public.user_settings TO authenticated;
GRANT SELECT, DELETE ON public.notifications TO authenticated;
GRANT INSERT (recipient_id, notification_type, title, body, metadata)
  ON public.notifications TO authenticated;
GRANT UPDATE (read_at) ON public.notifications TO authenticated;
GRANT SELECT ON public.activity_events TO authenticated;

INSERT INTO public.profiles (user_id, full_name)
SELECT
  u.id,
  COALESCE(
    NULLIF(
      pg_catalog.left(pg_catalog.btrim(u.raw_user_meta_data ->> 'full_name'), 120),
      ''
    ),
    NULLIF(
      pg_catalog.left(pg_catalog.split_part(COALESCE(u.email, ''), '@', 1), 120),
      ''
    ),
    'New user'
  )
FROM auth.users AS u
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO public.user_roles (user_id, role_id)
SELECT p.user_id, 'employee'
FROM public.profiles AS p
ON CONFLICT (user_id, role_id) DO NOTHING;
