# CourseOS — local setup

CourseOS is a Next.js (App Router, TypeScript, Tailwind) app on Supabase + Vercel.

## 1. Supabase

1. Create a project at https://supabase.com.
2. Run the migrations in `supabase/migrations/` in order (SQL editor or `supabase db push`):
   - `20261226000001_init.sql` — schema, RLS, auth hook function, profile trigger
   - `20261226000002_import_course.sql` — atomic playlist import RPC
3. **Auth → Providers → Google:** enable Google. Create an OAuth client in Google Cloud Console with redirect URI
   `https://<project-ref>.supabase.co/auth/v1/callback`.
4. **Auth → URL Configuration:** set Site URL to `http://localhost:3000` (and your Vercel URL), and add
   `http://localhost:3000/auth/callback` and `https://<your-vercel-domain>/auth/callback` as redirect URLs.
5. **Auth → Hooks → Before User Created:** enable the Postgres hook pointing to `public.before_user_created`
   (or add to `supabase/config.toml`):
   ```toml
   [auth.hook.before_user_created]
   enabled = true
   uri = "pg-functions://postgres/public/before_user_created"
   ```
6. Insert the 5 invited emails (lowercase):
   ```sql
   insert into public.allowed_emails (email) values ('you@example.com');
   ```
   The table rejects a 6th row and is not accessible from the client.

## 2. YouTube Data API

Create an API key in Google Cloud Console with **YouTube Data API v3** enabled. Restrict the key to that API.

## 3. Environment

Copy `.env.example` to `.env.local` and fill in:

- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Supabase API settings
- `SUPABASE_SERVICE_ROLE_KEY` — server-only (cron + account deletion)
- `YOUTUBE_API_KEY` — server-only
- `CRON_SECRET` — any random string; Vercel cron sends it as a Bearer token

## 4. Run

```bash
npm install
npm test        # scheduler unit tests
npm run dev     # http://localhost:3000
```

## 5. Deploy (Vercel)

Import the repo, add the same env vars, and deploy. `vercel.json` schedules the daily refresh job at
`/api/cron/refresh` (03:00 UTC). Add the production `/auth/callback` URL in Supabase Auth settings.

## Project rules

See `claude.md`. PRD is `prd.md` (v1.4).
