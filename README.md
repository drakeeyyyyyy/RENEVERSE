# Hope ERP

## Run

Open `index.html` in a current browser. No package installation or database server is needed. The sign-in and account creation pages use the browser's IndexedDB database named `HopeERP`.

You can also open `login.html` or `create-user.html`; both route to the matching panel in `index.html`.

## Post-login application

After a successful sign-in, the browser session is stored in `sessionStorage` and the user is sent to `app.html`. The application includes Overview, Customers, Orders, Inventory, Reports, Notifications, My profile, and Settings. Use the sidebar or the profile menu to navigate; signing out clears the session and returns to `index.html#login`. Direct visits to `app.html` without a session redirect to sign-in.

`hope-app.js` provides the shared page shell interactions and sample operational records. Sample customer/order creation, inventory edits, notification read state, profile details, and display preferences are saved in browser storage for the signed-in local account. Dashboard and report summaries update from those listed records. CSV exports are explicitly marked as sample data. Password changes use the same local IndexedDB account store and PBKDF2-SHA-256 hashing as sign-in.

There is no backend API implementation or endpoint contract in this repository. No server requests are made, and browser-stored records are not shared across devices or users. Before using the app for operational data, agree on the authenticated API's endpoints, methods, request/response formats, session/token lifecycle, and error contract, then replace the local sample-data adapter. The local browser session is not server-side authorization and is not suitable for protecting sensitive business data.

## Account database

The database creates a `users` object store with an auto-incrementing `id` and a unique `email` index. Each account stores its name, normalized email, creation time, a random salt, and a PBKDF2-SHA-256 password hash. Passwords are not stored directly. The same browser profile and device are required to see an account again.

Use a modern browser with IndexedDB and Web Crypto enabled. If browser security settings block password hashing, run the site from `localhost` or HTTPS.

This is a local prototype, not a production authentication service: data is not shared across devices, and there is no server-side authorization or account recovery. Do not use it to protect real business or sensitive data. A production ERP needs a server-backed database and authentication service.

<!-- JS branch placeholder -->
