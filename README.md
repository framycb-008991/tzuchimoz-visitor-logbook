# Tzu Chi Mozambique Visitor Logbook

A small relational web information system built from the teacher's specification. Visitors select an event and check in; authenticated staff can view, filter, and export the visitor log.

## Files

- `index.html` — visitor form and staff dashboard
- `styles.css` — responsive interface
- `app.js` — Supabase connection and application logic
- `config.js` — your public Supabase URL and anon key
- `supabase-setup.sql` — database tables, relationship, security policies, and sample events

## Connect Supabase

1. Create a project at <https://supabase.com>.
2. Open **SQL Editor**, paste all of `supabase-setup.sql`, and click **Run**.
3. Open **Project Settings → API** and copy the Project URL and anon/public key.
4. Paste them into `config.js`. Never use the `service_role` key in browser code.
5. In **Authentication → Users**, add a staff user for the dashboard.
6. Open `index.html` through a local server to test it.

## Publish with GitHub Pages

1. Create a new empty GitHub repository.
2. Upload or push every project file to the repository's `main` branch.
3. Open **Settings → Pages**.
4. Under **Build and deployment**, choose **Deploy from a branch**, `main`, and `/ (root)`.
5. Save and wait for GitHub to show the public website link.

The anon key may be visible in `config.js`; this is expected. Supabase Row Level Security controls what visitors may do. Keep the `service_role` key private.
