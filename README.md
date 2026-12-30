# Captain's Collective website

A static site (no build step) with an admin panel at `/admin`.

- `index.html` — the public site: hero, about, ride calendar, gallery, join.
- `admin/` — crew sign-in, then tabs for rides, photos and site text.
- `css/site.css` — all styles. Colours and fonts are in the THEME block at the top.
- `js/config.js` — Supabase URL and anon key. Empty = demo mode.
- `js/store.js` — reads and writes content (Supabase, or this browser in demo mode).
- `img/` — logo files (`logo.webp`, `logo-sm.webp`).
- `supabase/schema.sql` — tables, access rules and the photo bucket.

## Going live

1. **Supabase** (free plan): create a project, open SQL Editor, run `supabase/schema.sql`.
2. In Authentication > Users, add a login for each crew admin, then run for each:
   `insert into public.admins (user_id) select id from auth.users where email = 'their@email';`
3. In Project Settings > API, copy the Project URL and the anon public key into `js/config.js`.
4. **GitHub**: push this folder to a repository.
5. **Vercel**: Add New > Project > import the repository. Framework preset: Other. No build command, output directory is the root. Deploy.
6. Optional: add a custom domain in Vercel > Project > Settings > Domains.

Without step 3 the site runs in demo mode: the admin panel works, but changes stay in the visitor's own browser.
