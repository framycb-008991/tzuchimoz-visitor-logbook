# Mecuzi Digital Farm

This standalone department module lives under `farm/`. Build it from this directory with `npm ci`, `npm run lint`, and `npm run build`. Its `dist/` can be hosted at a standalone URL or under a `/farm/` path. The root visitor logbook remains its own application.

## Farm Supabase setup

Use a dedicated Farm Supabase project for Auth, migrations, and the `employee-sign-in` Edge Function. In `.env.local`, set the Farm project URL and publishable key from `.env.example`. Apply migrations from this directory to the Farm project and deploy `employee-sign-in`. Disable public signup in hosted Auth settings and keep the Auth password endpoint rate limit enabled. The Edge Function relays that limit and returns generic credential errors.

Provision staff in Farm Auth with a confirmed email alias of `<employee-number>@staff.mecuzi.invalid` and a password through your administrator workflow. Use lowercase letters, digits and hyphens for the alias prefix. Staff enter their employee number and password. The module stores its session under a dedicated browser storage key. Use synthetic accounts during integration testing.

For Farm administrators, set `app_metadata.role` to `administrator` through the Farm Auth Admin API. The Administration section links to the existing visitor logbook, which keeps its own sign-in and database. When hosting Farm separately, set `VITE_VISITOR_LOGBOOK_URL` to the existing logbook URL. When hosting Farm at `/farm/` under the logbook, the default link opens the parent path.

The current scaffold provides a sign-in screen and a signed-in landing view. Business workflow screens, role and record authorization, and account lifecycle features are pending. The included SQL migrations deny direct browser access to the Farm reference tables. Apply synthetic seed data only in development and CI.
