# Hope Inc. database and backend


## Architecture


The current project is a static HTML/CSS/JavaScript site with sign-in and account-creation forms. It has no application server or package manager. The agreed backend is Supabase: hosted PostgreSQL, Supabase Auth, and the PostgREST API with row-level security (RLS). This avoids adding a separate server or a second database system.


The checked-in migration creates user/application support tables: `profiles`, `roles`, `permissions`, `user_roles`, `role_permissions`, `user_settings`, `notifications`, and `activity_events`. Product/sales records are not included in the initial migration because the current UI does not yet have backend endpoints for those tables; confirm any additional record models and endpoint shapes with the UI/UX and JavaScript developers before adding them.


## Post-login application


After a successful sign-in, browser session data is stored in `sessionStorage` and the user navigates to `app.html`. The application includes Overview, Customers, Orders, Inventory, Reports, Notifications, My profile, and Settings. Use the sidebar or the profile menu to navigate; signing out clears the session and returns to `index.html#login`. Direct visits to `app.html` without a session redirect to sign-in.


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