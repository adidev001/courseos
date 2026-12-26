
````markdown
# CourseOS PRD v1.4 (MVP)

26 December 2026 · Working title

## 1. Summary

CourseOS turns YouTube playlists into daily study plans and keeps them realistic when the learner falls behind.

**Users:** up to 5 invited people, mainly the builder and his girlfriend.

**Promise:** paste your playlists, set your daily time, show up and finish.

## 2. Success check

At least 3 of the 5 users study on 3 or more days in week 2.

## 3. Scope

**In:** Google sign-in limited to 5 emails, playlist import, up to 5 courses per user, per-course scheduling and Shift Schedule, Today screen, 7-day agenda, Courses page, player with resume, completion and undo, lesson-count progress, course and account deletion.

**Out:** external links, chapter splitting, notes, monthly calendar, drag-and-drop, deadline mode, lesson splitting, AI features, transcripts, spaced repetition, browser extension, analytics, exports, shared courses.

## 4. Functional requirements

### FR-0 Access
- Only emails in `allowed_emails` (maximum 5) can create an account, enforced with a Supabase “Before User Created” hook.

### FR-1 Import
- Read all pages of `playlistItems.list`; fetch durations with `videos.list` in batches of 50.
- Skip private, deleted, non-embeddable, live and upcoming videos, and show the count.
- A failed import saves nothing and offers a retry.
- Limits: 500 videos per playlist, 5 courses per user. Finished courses count.
- Reject a playlist the user already has.

### FR-2 Planning
- Time zone is one setting per user.
- Each course has its own study days (0 = Sunday to 6 = Saturday, at least one), daily minutes and playback speed.
- Effective time = duration ÷ speed.
- Lessons stay in order and are never split.
- Fill each study day until the next lesson would exceed the budget.
- A lesson longer than the budget gets its own day, marked “long session”.
- When adding or editing a course, show combined minutes for each weekday and the projected finish date.
- Changing settings reschedules only that course’s unfinished lessons.

### FR-3 Today
- Show today’s lessons from all courses, tagged by course, with total minutes.
- “Start Next” picks the oldest course first, then lesson position.
- Show overdue counts per course and offer Shift Schedule.
- On a rest day, show the next study date and “study anyway”.

### FR-4 Agenda
- Read-only next 7 days, with lessons and total minutes per date.

### FR-5 Player
- YouTube IFrame Player, autoplay off, YouTube controls, branding, links and ads untouched.
- Apply the course’s playback speed, or the nearest speed the video offers.
- Save position on pause, on leaving and every 30 seconds.
- Complete on `ENDED` or “Mark complete”.
- Undo sets the scheduled date to today.
- Early completion does not move other lessons.
- Record a study day when playback starts.

### FR-6 Shift Schedule
- Reschedule one course’s unfinished lessons from today using FR-2.
- Show old and new finish dates before applying.

### FR-7 Courses
- List courses with lesson-count progress, finish date, settings and delete.

## 5. YouTube requirements
- Refresh or delete stored API data within 30 days. A daily job refreshes rows older than 25 days and removes unavailable videos.
- Publish short privacy and terms pages meeting Developer Policies section III.A, with the YouTube Terms of Service link.
- Delete user data within 7 days of a request.
- Check Made for Kids status and turn off tracking where required.
- No scraping, transcripts or downloads.
- Show YouTube as the source.

## 6. Data model

RLS on every table. User tables use `auth.uid() = user_id` for reads and writes. `allowed_emails` has no client access.

```sql
create table allowed_emails (
  email text primary key
);

create table profiles (
  user_id uuid primary key references auth.users on delete cascade,
  time_zone text not null
);

create table courses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  youtube_playlist_id text not null,
  title text not null,
  study_days smallint[] not null check (cardinality(study_days) > 0),
  daily_minutes int not null check (daily_minutes > 0),
  playback_speed numeric not null default 1
    check (playback_speed between 0.25 and 2),
  created_at timestamptz not null default now(),
  api_refreshed_at timestamptz not null default now(),
  unique (user_id, youtube_playlist_id),
  unique (id, user_id)
);

create table lessons (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null,
  user_id uuid not null,
  youtube_video_id text not null,
  title text not null,
  position int not null,
  duration_seconds int not null check (duration_seconds > 0),
  made_for_kids boolean not null,
  api_refreshed_at timestamptz not null default now(),
  scheduled_date date,
  last_position_seconds int not null default 0,
  completed_at timestamptz,
  foreign key (course_id, user_id)
    references courses (id, user_id) on delete cascade,
  unique (course_id, position)
);

create table study_days (
  user_id uuid not null references auth.users on delete cascade,
  date date not null,
  primary key (user_id, date)
);

create index on lessons (user_id, scheduled_date);
```

## 7. Non-functional requirements
- Works on phones.
- API keys stay on the server.
- Quota errors keep existing courses usable.
- Enforce the 5-course limit on the server.

## 8. Plan

About 9 to 11 part-time days (unvalidated).

| Phase | Work | Done when |
|---|---|---|
| 1 | Auth, allowlist, schema, RLS, import | Uninvited email is rejected; users cannot see each other’s data |
| 2 | Scheduler, Today, agenda, Courses, Shift | Tests pass for multiple courses, long lessons, rest days, time zones |
| 3 | Player, resume, completion, undo | All work on a phone |
| 4 | Policy pages, refresh job, deletion, deploy | Section 5 passes |
| 5 | 5 users for 2 weeks | Success check reviewed |
````