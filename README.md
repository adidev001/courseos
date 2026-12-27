# CourseOS

> **Turn your playlists into progress.**
> Your learning plan, built around the time you actually have.

CourseOS turns public YouTube playlists into realistic daily study plans — and keeps them realistic when life gets in the way. Paste a playlist, set your daily time, show up and finish. When you fall behind, **Shift Schedule** recalculates your remaining lessons from today without ever touching completed work.

Built for a small group (the first 10 accounts sign up freely, then invite-only), with a focus on **reliable schedule recovery** as the core differentiator.

---

## Table of contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Project structure](#project-structure)
- [Getting started](#getting-started)
  - [1. Prerequisites](#1-prerequisites)
  - [2. Clone & install](#2-clone--install)
  - [3. Supabase setup](#3-supabase-setup)
  - [4. YouTube Data API](#4-youtube-data-api)
  - [5. Environment variables](#5-environment-variables)
  - [6. Run locally](#6-run-locally)
- [Database](#database)
- [How scheduling works](#how-scheduling-works)
- [API routes](#api-routes)
- [Testing](#testing)
- [Deployment](#deployment)
- [YouTube API compliance](#youtube-api-compliance)
- [Security](#security)
- [Design system](#design-system)
- [Project rules](#project-rules)
- [Troubleshooting](#troubleshooting)
- [Roadmap / out of scope](#roadmap--out-of-scope)

---

## Features

| Area | What it does |
|---|---|
| **Access control** | Google sign-in is open to the first 10 unique accounts; after that it is invite-only (`allowed_emails`). Enforced server-side by a Supabase **Before User Created** auth hook. |
| **Playlist import** | Reads every page of `playlistItems.list`, fetches durations in batches of 50 via `videos.list`. Skips private, deleted, non-embeddable, live and upcoming videos and reports the skipped count. Atomic: a failed import saves nothing. Limits: 500 videos/playlist, 5 courses/user. Duplicate playlists rejected. |
| **Per-course planning** | Each course has its own study days, daily minutes and playback speed. Effective time = duration ÷ speed. Lessons stay in order and are never split. |
| **Today dashboard** | Your daily command center: greeting, daily target, completed count, remaining study time, today's lessons with Start/Resume, overall progress, overdue indicator and Shift Schedule. Rest days show the next study date and **Study anyway**. |
| **Weekly agenda** | Read-only next 7 days with a minute-per-day overview and lessons grouped by date. |
| **Player** | YouTube IFrame Player with autoplay off and YouTube controls/branding untouched. Applies the course speed (or the nearest the video offers), resumes from the saved position, saves on pause/leave/every 30 s, completes on `ENDED` or **Mark complete**, supports **Undo**, and records a study day when playback starts. Includes an "Up next" playlist sidebar. |
| **Shift Schedule** | Reschedules one course's unfinished lessons from today using the same engine. Previews old vs new finish date before applying. Completed lessons never move. |
| **Courses** | List with lesson-count progress, finish date, settings and delete; detail page with study plan editor, Shift Schedule, lesson list and danger zone. |
| **Settings** | Editable display name, time zone, account stats (courses, videos done, in progress, study time), sign out, account deletion. |
| **Theme** | Light/dark mode with persisted preference and no first-paint flash. |
| **YouTube compliance** | Daily refresh job (25-day refresh, 30-day expiry), privacy & terms pages, immediate account deletion, Made for Kids handling, no scraping/downloads/transcripts. |

---

## Tech stack

- **Framework:** Next.js 15 (App Router) + React 19 + TypeScript (strict)
- **Styling:** Tailwind CSS v4 + a small custom design system in `app/globals.css` (liquid-glass surfaces, warm editorial palette)
- **Auth & database:** Supabase (Postgres, Auth, RLS, Edge-compatible JS client)
- **External API:** YouTube Data API v3 (server-side only)
- **Hosting:** Vercel (with a daily cron job)
- **Tests:** Vitest

---

## Architecture

```
Browser (Next.js App Router, React Server Components + client components)
   │
   ├── Supabase Auth (Google OAuth) ──> Before User Created hook ──> first 10 free, then allowed_emails
   ├── Supabase Postgres (RLS: auth.uid() = user_id on every table)
   └── Next.js route handlers (/app/api/*) — server-side only
         ├── YouTube Data API v3 (YOUTUBE_API_KEY never leaves the server)
         ├── Scheduling engine (lib/scheduler.ts, pure TypeScript)
         └── Supabase service-role client (cron refresh + account deletion only)
```

- **Server Components** read data with the user's session (RLS enforced).
- **Route handlers** perform mutations and external calls; secrets stay server-side.
- **`lib/scheduler.ts`** is pure and framework-free — it is used by import, settings edits, Shift Schedule and Study Anyway, and is covered by unit tests.

---

## Project structure

```
studytracker/
├── app/
│   ├── (app)/                 Authenticated app shell (sidebar + mobile nav)
│   │   ├── home/              Welcome dashboard
│   │   ├── today/             Today command center
│   │   ├── agenda/            Next 7 days
│   │   ├── courses/           Course list + add course
│   │   │   └── [id]/          Course detail, settings, Shift Schedule, lessons
│   │   ├── player/[lessonId]/ Focused learning screen
│   │   └── settings/          Profile, time zone, account
│   ├── api/                   Route handlers (import, courses, lessons, profile, cron, account)
│   ├── auth/callback/         OAuth code exchange
│   ├── login/                 Landing page (signed-out)
│   ├── privacy/  terms/       Policy pages
│   ├── layout.tsx             Fonts, theme bootstrap, metadata
│   └── globals.css            Design tokens + glass design system
├── components/                Reusable UI components
│   ├── ui/                    Reserved for shared primitives
│   ├── Nav.tsx                Sidebar, mobile header, mobile nav
│   ├── PlayerClient.tsx       YouTube IFrame player + progress/completion
│   ├── AddCourseForm.tsx      Playlist import flow with live schedule preview
│   ├── CourseSettingsForm.tsx Study plan editor
│   ├── ShiftSchedulePanel.tsx Recovery preview + confirm
│   ├── ProfileNameForm.tsx    Editable display name
│   ├── ThemeProvider.tsx      Dark mode context + toggle
│   ├── ToastProvider.tsx      Toast notifications
│   └── …                      Buttons/forms for auth, account, time zone, delete
├── lib/
│   ├── scheduler.ts           Pure FR-2 scheduling engine
│   ├── dates.ts               Time-zone-aware date helpers
│   ├── youtube.ts             YouTube Data API client (paging, batching, filtering)
│   ├── data.ts                Typed Supabase read helpers
│   ├── auth.ts                Server-side requireUser()
│   ├── types.ts               Shared types + constants
│   └── supabase/              client / server / admin / middleware clients
├── supabase/
│   ├── config.jsonc           Supabase CLI project config (auth, hook, redirects)
│   └── migrations/            SQL migrations (schema, RLS, RPC, profile name)
├── tests/scheduler.test.ts    Unit tests for the scheduling engine
├── vercel.json                Daily cron schedule
├── prd.md                     Product requirements (v1.4)
└── claude.md                  Project rules
```

---

## Getting started

### 1. Prerequisites

- Node.js 20+ and npm
- A Supabase project
- A Google Cloud project with **YouTube Data API v3** enabled and an API key
- A Google OAuth client (for Supabase Google sign-in)

### 2. Clone & install

```bash
git clone <your-repo-url> studytracker
cd studytracker
npm install
```

### 3. Supabase setup

1. **Link the CLI** (project ref from your Supabase dashboard):
   ```bash
   npx supabase link --project-ref <your-project-ref>
   ```
2. **Push the migrations**:
   ```bash
   npx supabase db push --dry-run --remote   # preview
   npx supabase db push --yes --remote       # apply
   ```
   This creates `allowed_emails`, `profiles`, `courses`, `lessons`, `study_days`, RLS policies, the `import_course` RPC, the `before_user_created` hook function and the profile-creation trigger.
3. **Enable Google OAuth** — Supabase → Authentication → Providers → Google. In Google Cloud Console create an OAuth client with redirect URI:
   ```
   https://<project-ref>.supabase.co/auth/v1/callback
   ```
4. **URL configuration** — Authentication → URL Configuration:
   - Site URL: `http://localhost:3000` (and your production URL)
   - Redirect URLs: `http://localhost:3000/auth/callback` (and `https://<your-domain>/auth/callback`)
5. **Before User Created hook** — Authentication → Hooks → enable Postgres hook pointing to `public.before_user_created`. (Also configured in `supabase/config.jsonc`; `npx supabase config push --yes` can push auth settings.)
6. **Account limit** — the first 10 unique accounts can sign up freely. After that, add extra emails (lowercase) to the invite list in the SQL editor:
   ```sql
   insert into public.allowed_emails (email) values ('friend@example.com');
   ```

### 4. YouTube Data API

1. In Google Cloud Console, enable **YouTube Data API v3**.
2. Create an API key and restrict it to YouTube Data API v3.
3. Add it as `YOUTUBE_API_KEY` (server-only).

### 5. Environment variables

Copy `.env.example` to `.env.local` and fill in:

| Variable | Where to get it | Notes |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API | Public |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Project Settings → API (publishable key) | Public |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project Settings → API (secret key) | **Server-only** — cron refresh + account deletion |
| `YOUTUBE_API_KEY` | Google Cloud Console | **Server-only** |
| `CRON_SECRET` | Any random string | Sent by Vercel cron as `Authorization: Bearer <CRON_SECRET>` |

> Never commit `.env.local` — it is ignored by git. Never paste secrets into chat or client-side code.

### 6. Run locally

```bash
npm run dev        # http://localhost:3000
npm test           # scheduler unit tests
npm run build      # production build + type check
```

Open `http://localhost:3000`, sign in with a Google account, and you'll land on the app.

---

## Database

All tables live in `public` with **Row Level Security enabled**. User-owned tables use `auth.uid() = user_id` for reads and writes.

| Table | Purpose |
|---|---|
| `allowed_emails` | Invite allowlist used after the first 10 accounts. No client access — grants revoked from `anon`/`authenticated`. |
| `profiles` | Per-user settings: `time_zone`, `display_name`. |
| `courses` | Imported playlists with `study_days`, `daily_minutes`, `playback_speed`, `api_refreshed_at`. Unique `(user_id, youtube_playlist_id)` and `(id, user_id)`. |
| `lessons` | Ordered lessons with duration, `made_for_kids`, `scheduled_date`, `last_position_seconds`, `completed_at`. Unique `(course_id, position)`; composite FK cascades with the course. |
| `study_days` | One row per user per day playback started. |

Functions:

- **`public.before_user_created(jsonb)`** — auth hook; allows the first 10 accounts freely, then requires the email to be in `allowed_emails`.
- **`public.handle_new_user()`** — creates a `profiles` row on signup.
- **`public.import_course(...)`** — atomic import RPC; enforces the 5-course / 500-video / duplicate checks server-side.

Migrations live in `supabase/migrations/` and are applied in order.

---

## How scheduling works

`lib/scheduler.ts` is a pure function used everywhere a schedule is produced:

```ts
scheduleLessons(lessons, { study_days, daily_minutes, playback_speed, startDate })
// → { dates, longSessionLessonIds, finishDate, minutesByWeekday }
```

Rules (FR-2):

1. Lessons are placed in **position order**, never split.
2. **Effective time** = `duration_seconds / playback_speed / 60` minutes.
3. Each study day (weekday 0 = Sunday … 6 = Saturday, in the user's time zone) is filled until the next lesson would exceed `daily_minutes`.
4. A lesson longer than the budget gets **its own day** and is marked a "long session".
5. Changing settings or using **Shift Schedule** reschedules **only unfinished lessons** from today; completed lessons never move.
6. Early completion never shifts other lessons.

"Today" is computed in the user's `profiles.time_zone` via `Intl.DateTimeFormat`, never from UTC midnight.

---

## API routes

| Route | Methods | Purpose |
|---|---|---|
| `/api/import/preview` | `POST` | Fetch playlist metadata and lessons for the import preview (no DB writes). |
| `/api/import` | `POST` | Validate, import atomically via RPC, and schedule from today. |
| `/api/courses/[id]` | `DELETE` | Delete a course (cascades lessons). |
| `/api/courses/[id]/settings` | `PATCH` | Update study days/minutes/speed and reschedule unfinished lessons. |
| `/api/courses/[id]/shift` | `GET`, `POST` | Preview (`GET`) and apply (`POST`) Shift Schedule. |
| `/api/lessons/[id]` | `PATCH` | `progress`, `complete`, `undo`, `study_day`. |
| `/api/study-anyway` | `POST` | Pull the next unfinished lesson forward to today. |
| `/api/profile` | `PATCH` | Update `display_name` and/or `time_zone`. |
| `/api/account/delete` | `POST` | Delete the user via service role (cascades all data). |
| `/api/cron/refresh` | `GET` | Daily YouTube data refresh (protected by `CRON_SECRET`). |
| `/auth/callback` | `GET` | Exchange OAuth code for a session. |

---

## Testing

```bash
npm test           # vitest run — scheduler engine tests
npx tsc --noEmit   # strict type check
npm run build      # production build
```

`tests/scheduler.test.ts` covers: packing lessons per day, rest days, long-session days, playback-speed math, ordering, rescheduling with completed lessons, early completion, time-zone "today", and finish-date projection.

---

## Deployment

1. Push the repository to GitHub.
2. Import it in **Vercel** (framework: Next.js).
3. Add the five environment variables in Vercel → Project Settings → Environment Variables.
4. Deploy. `vercel.json` registers the daily cron at `/api/cron/refresh` (03:00 UTC), authenticated with `CRON_SECRET`.
5. In Supabase → Authentication → URL Configuration, set the production Site URL and add `https://<your-domain>/auth/callback`.
6. Push migrations (`npx supabase db push --yes --remote`) if you haven't already.

---

## YouTube API compliance

- Stored API data is refreshed by a daily job; rows older than 25 days are refreshed, unavailable videos are removed, and data that cannot be refreshed is deleted before 30 days.
- `/privacy` and `/terms` pages include the **YouTube Terms of Service** link and state YouTube as the video source.
- Account deletion removes all user data immediately (well within 7 days).
- Made for Kids status is stored per lesson and respected.
- No scraping, transcripts, or downloads. Videos play through the official YouTube IFrame Player with YouTube controls, branding, links and ads untouched.

---

## Security

- **RLS on every table**; user tables scope rows to `auth.uid() = user_id`.
- `allowed_emails` has no client grants and is only readable by the auth hook (`security definer`, `supabase_auth_admin`).
- Service-role and YouTube keys are only used in server route handlers and never exposed to the browser.
- The 5-course / 500-video limits are enforced server-side in the `import_course` RPC as well as in the route.
- Strict TypeScript throughout.

---

## Design system

The UI is a warm editorial palette with Apple-style **liquid glass** surfaces:

- **Tokens** in `app/globals.css`: `--paper`, `--surface`, `--ink`, `--muted`, `--line`, `--accent` (burnt vermilion), plus semantic success/warn/danger and dark-mode overrides under `.dark`.
- **Components:** `.card` / `.glass` (frosted blur + specular inner rim), `.glass-chrome` (floating nav), `.btn` variants (primary gradient capsule, frosted secondary, ghost, danger), `.input`/`.select` glass wells, `.badge-*`, `.progress`, `.skeleton`, `.toast`.
- **Typography:** Inter for UI, Instrument Serif for display headings.
- **Ambient background:** soft drifting colour fields + subtle grain behind the glass.
- **Accessibility:** visible focus rings, semantic HTML, `prefers-reduced-motion` support, touch-friendly mobile navigation.

---

## Project rules

See `claude.md` and `prd.md` (v1.4). Highlights:

- Follow the PRD strictly; no features outside MVP scope.
- Preserve playlist order; never split lessons; never reschedule completed lessons.
- Handle user time zones correctly.
- Keep secrets server-side and enforce RLS.
- Workflow: inspect → plan → test important logic → implement incrementally → run tests/lint → review security/edge cases → summarize.

---

## Troubleshooting

| Symptom | Likely cause / fix |
|---|---|
| "CourseOS is invite-only now." | 10 accounts already exist. Add the email to `allowed_emails` (lowercase). |
| `Unable to exchange external code` on sign-in | Google OAuth client secret mismatch or redirect URI missing (`https://<ref>.supabase.co/auth/v1/callback`). |
| "Playlist not found or is private" | The playlist must be public/unlisted. |
| "No importable videos found" | All videos were private, deleted, live, upcoming or non-embeddable. |
| YouTube API key errors | Ensure YouTube Data API v3 is enabled and the key is restricted by API (not HTTP referrer) for server-side calls. |
| `column profiles.display_name does not exist` | Push the latest migration: `npx supabase db push --yes --remote`. |
| Cron returns 401 | `CRON_SECRET` is set in Vercel but the request lacks the matching Bearer token. |

---

## Roadmap / out of scope

Not in this MVP (per PRD v1.4): external links, chapter splitting, notes, monthly calendar, drag-and-drop, deadline mode, lesson splitting, AI features, transcripts, spaced repetition, browser extension, analytics, exports, shared courses.

---

<p align="center"><sub>CourseOS — paste a playlist. Set your daily time. Show up and finish.</sub></p>
