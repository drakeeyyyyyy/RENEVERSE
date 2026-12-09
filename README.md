# Hope Inc. database and backend


## Architecture


The current project is a static HTML/CSS/JavaScript site with sign-in and account-creation forms. It has no application server or package manager. The agreed backend is Supabase: hosted PostgreSQL, Supabase Auth, and the PostgREST API with row-level security (RLS). This avoids adding a separate server or a second database system.


The checked-in migration creates user/application support tables: `profiles`, `roles`, `permissions`, `user_roles`, `role_permissions`, `user_settings`, `notifications`, and `activity_events`. Product/sales records are not included in the initial migration because the current UI does not yet have backend endpoints for those tables; confirm any additional record models and endpoint shapes with the UI/UX and JavaScript developers before adding them.


## Post-login application


After a successful sign-in, browser session data is stored in `sessionStorage` and the user navigates to `app.html`. The app route verifies the user with Supabase; the cached identity is not treated as an authentication credential. The application includes Overview, Customers, Orders, Inventory, Reports, Notifications, My profile, and Settings. Use the sidebar or the profile menu to navigate; signing out clears the local Supabase session and returns to `index.html#login`. Direct visits to `app.html` without a valid session redirect to sign-in.


Until all client views are wired to live Supabase queries, `hope-app.js` provides shared page shell interactions and sample operational records in browser storage for the signed-in session. Replace local sample-data handlers with live Supabase queries as each view is connected, and never rely on client-side storage alone for authorization or sensitive business data.


## Requirements and setup


You need:
- An existing Supabase project with PostgreSQL 15 or newer and Supabase Auth enabled.
- Supabase CLI for applying migrations to the project.
- A modern browser and any static HTTP server for local frontend work. Docker is not required for the hosted-project workflow.


1. Install the Supabase CLI using the official Supabase instructions.
2. From this repository root, authenticate and link the existing project:


```powershell
supabase login
supabase link --project-ref YOUR_PROJECT_REF
```

3. Review the migration, then apply it to the linked project:

```powershell
supabase db push
```

The migration creates the user/application tables, policies, triggers, and seeded roles. It does not create live customer, order, inventory, or report APIs.

4. In Supabase Authentication URL Configuration, set the local site URL and allowed redirect URLs for the static server you use.
5. In Project Settings → API, copy the project URL and publishable key into `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in `hope-auth.js`. The publishable key is intended for browser use; never put a `service_role` or other secret key in frontend code.
6. Serve this folder over localhost (for example, `python -m http.server 8000`) and open `http://localhost:8000/index.html`.

The Supabase JavaScript v2 SDK is loaded by `index.html` and `app.html`; no client package manifest or custom server is needed. The account forms and protected-page session validation use Supabase Auth. Customer, order, inventory, profile, notification, and preference workflows that are labeled as sample/local remain in browser storage and are not synchronized to the database.

### Authentication troubleshooting

- Replace both placeholder values in `hope-auth.js` with the exact project URL and publishable key from the same Supabase project. Remove surrounding whitespace; do not use a `service_role` or other secret key.
- In Supabase Authentication → URL Configuration, set the Site URL to the local app origin and add each origin you use (for example, `http://localhost:8000` and `http://127.0.0.1:8000`) to the allowed redirect URLs. If your server uses another port, add that exact origin too.
- Open the site through the local HTTP server, not as a `file://` URL. For a network error, verify the project is active and check the browser's Network/Console panels for DNS, CORS, offline, VPN, or extension-blocking errors.
- With email confirmations enabled, sign-up may ask the user to confirm their email before the first sign-in; this is expected and is not a failed account creation.