# Hope Inc. database and backend

## Architecture

The current project is a static HTML/CSS/JavaScript site with sign-in and account-creation forms. It has no application server or package manager. The agreed backend is Supabase: hosted PostgreSQL, Supabase Auth, and the PostgREST API with row-level security (RLS). This avoids adding a separate server or a second database system.

The checked-in migration creates only user/application support tables: profiles, roles and permissions, settings, notifications, and activity history. Product/sales records are intentionally not included because the current UI has no such workflows and the selected scope is user/application modules.

## Requirements and setup

- An existing Supabase project with PostgreSQL 15 or newer and Supabase Auth enabled.
- Supabase CLI for applying migrations to the project.
- A modern browser and any static HTTP server for local frontend work. Docker is not required for the hosted-project workflow.

1. Install the Supabase CLI using the official Supabase instructions.
2. From this repository root, authenticate and link the existing project:

   ```powershell
   supabase login
   supabase link --project-ref YOUR_PROJECT_REF
   ```

3. Review the additive migration, then apply it:

   ```powershell
   supabase db push
   ```

   It creates new tables, policies, triggers, and seeded role/permission definitions; it does not drop or reset existing data. If the project already contains tables with these names, inspect them before applying.
4. In Supabase **Authentication → URL Configuration**, set the local site URL to `http://localhost:8000` and allow the local redirect URL. Configure email confirmation to match team policy.
5. In **Project Settings → API**, copy the project URL and the publishable key. Set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in the existing `hope-auth.js`. The publishable key is intended for browser use. Never put a `service_role` or other secret key in frontend code.
6. Serve this folder over localhost (for example, `python -m http.server 8000`) and open `http://localhost:8000/index.html`. `login.html` and `create-user.html` continue to route to the existing sign-in/account-creation panels.

The Supabase SDK is loaded from its v2 CDN bundle by `index.html`; no client package manifest or custom server is needed. Browser calls use the user's Supabase Auth JWT, and RLS determines which rows that user may access.

## Schema and relationships

- `profiles.user_id` is the primary key and foreign key to `auth.users.id`. A database trigger creates a profile after Supabase Auth creates an account. Passwords and email credentials remain in Supabase Auth, never in the application tables.
- `roles` and `permissions` are lookup tables. `user_roles` and `role_permissions` implement many-to-many role assignments. The migration seeds `administrator` and `employee`; new and existing accounts receive the least-privileged `employee` role. Administrator access must be granted separately.
- `user_settings.user_id` is a one-to-one relationship with `profiles`; theme, locale, and time zone have constrained values and defaults.
- `notifications.recipient_id` references `profiles`; each notification has a type, title, optional body/JSON metadata, creation time, and nullable read time.
- `activity_events.actor_user_id` references `profiles`. Database triggers add profile/settings change events without recording the changed values. Authenticated clients can read permitted history but cannot insert or alter events directly.

The migration adds indexes for notification/activity timelines and role lookup, primary/foreign keys, check constraints, and RLS policies. `get_my_permissions()` returns the signed-in user's permission codes. Role assignments are not writable from the browser.

To grant the initial administrator after creating that person through the sign-up form, run this once in the Supabase SQL Editor, replacing the email:

```sql
INSERT INTO public.user_roles (user_id, role_id)
SELECT id, 'administrator'
FROM auth.users
WHERE email = 'admin@example.com'
ON CONFLICT DO NOTHING;
```

## API contract for the JavaScript client

`hope-auth.js` exposes `window.hopeSupabase.getClient()`. It returns the configured Supabase client, which attaches the current user's JWT. Check every returned `{ data, error }`; do not use a service-role key in the browser.

| Operation | Supabase endpoint | Authorization |
| --- | --- | --- |
| Sign up/sign in | Supabase Auth `auth.signUp` / `auth.signInWithPassword` | Supabase Auth |
| Read/update profile | `GET` / `PATCH /rest/v1/profiles?user_id=eq.<user-id>` | Own profile; admins with `users.read` / `users.manage` |
| Read/create/update/delete settings | `GET` / `POST` / `PATCH` / `DELETE /rest/v1/user_settings` | Own settings; `settings.manage` for admin access |
| Read/create/update/delete notifications | `GET` / `POST` / `PATCH` / `DELETE /rest/v1/notifications` | Own notifications; `notifications.manage` for admin access |
| Read activity | `GET /rest/v1/activity_events?order=created_at.desc&limit=50` | Own activity; `activity.read` for all-user history |
| Read current user's permissions | `POST /rest/v1/rpc/get_my_permissions` | Signed-in user |

Use the authenticated user's ID from `supabase.auth.getUser()` in profile/settings requests; RLS still checks it against the JWT and prevents selecting another user's row. Settings are keyed by `user_id` and can be saved using `supabase.from('user_settings').upsert(..., { onConflict: 'user_id' })`. Notifications can be filtered with PostgREST, for example `is('read_at', null)` for unread items, ordered newest-first, and paginated with `limit`/`range`. The database only allows users to create notifications for themselves; cross-user notification delivery requires a trusted server-side function.

Example calls for the JavaScript developer:

```js
const supabase = window.hopeSupabase.getClient();
const { data: authData, error: authError } = await supabase.auth.getUser();
if (authError) throw authError;
const userId = authData.user.id;

const { data: profile, error: profileError } = await supabase
  .from("profiles")
  .select("user_id, full_name, department, avatar_url, created_at, updated_at")
  .eq("user_id", userId)
  .single();
if (profileError) throw profileError;

const { data: settings, error: settingsError } = await supabase
  .from("user_settings")
  .upsert({ user_id: userId, theme: "system", locale: "en", time_zone: "UTC" }, {
    onConflict: "user_id"
  })
  .select()
  .single();
if (settingsError) throw settingsError;

const { data: unread, error: notificationError } = await supabase
  .from("notifications")
  .select("notification_id, notification_type, title, body, created_at")
  .is("read_at", null)
  .order("created_at", { ascending: false })
  .limit(50);
if (notificationError) throw notificationError;
```

No separate application-record endpoint is defined because there are no such pages or fields in this project yet. Confirm any additional record model and endpoint shapes with the UI/UX and JavaScript developers before adding it.

## Security and existing local accounts

- RLS is enabled on every application table. Profile/settings/notification access is scoped to the current user, with explicit permission checks for administrator access.
- Role and permission tables are not writable through the public API. Account creation never accepts a role, preventing self-promotion.
- Profile/settings activity entries are generated by database triggers and have no client insert/update/delete permissions.
- Supabase Auth handles password hashing and session/JWT issuance. The browser only contains the public project URL and publishable key.
- The previous prototype stored password hashes in browser IndexedDB. This migration does not read, export, or delete that local database. Existing local-only accounts must register with the hosted Supabase project; no automatic password/account migration is performed.

## Verification

After applying the migration and creating a test account:

1. Confirm a matching `profiles` row exists for the Auth user.
2. Read and update that user's profile and settings through the client; verify a different user's row is denied.
3. Create, list, mark-read, and delete a notification as its recipient; verify another user cannot access it.
4. Update profile/settings and verify corresponding `activity_events` rows appear; confirm direct client inserts into `activity_events` are denied.
5. Assign the test user the administrator role in SQL Editor and call `supabase.rpc('get_my_permissions')`; verify the seeded permissions are returned.

No Supabase project URL/publishable key or Supabase CLI is configured in this checkout, so the remote migration and these live database/API checks have not been run here. `supabase db push` against the linked project is required before the application is connected to its hosted database.
