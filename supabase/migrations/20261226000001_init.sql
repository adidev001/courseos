-- CourseOS initial schema (PRD v1.4 section 6) + RLS + access hook

create table public.allowed_emails (
  email text primary key check (email = lower(email) and position('@' in email) > 1)
);

-- At most 5 invited emails (FR-0).
create or replace function public.enforce_allowed_email_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select count(*) from public.allowed_emails) >= 5 then
    raise exception 'allowed_emails is limited to 5 rows';
  end if;
  return new;
end;
$$;

create trigger allowed_emails_limit
  before insert on public.allowed_emails
  for each row execute function public.enforce_allowed_email_limit();

create table public.profiles (
  user_id uuid primary key references auth.users on delete cascade,
  time_zone text not null
);

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  youtube_playlist_id text not null,
  title text not null,
  study_days smallint[] not null check (
    cardinality(study_days) > 0
    and study_days <@ array[0,1,2,3,4,5,6]::smallint[]
  ),
  daily_minutes int not null check (daily_minutes > 0),
  playback_speed numeric not null default 1
    check (playback_speed between 0.25 and 2),
  created_at timestamptz not null default now(),
  api_refreshed_at timestamptz not null default now(),
  unique (user_id, youtube_playlist_id),
  unique (id, user_id)
);

create table public.lessons (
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
    references public.courses (id, user_id) on delete cascade,
  unique (course_id, position)
);

create table public.study_days (
  user_id uuid not null references auth.users on delete cascade,
  date date not null,
  primary key (user_id, date)
);

create index lessons_user_id_scheduled_date_idx on public.lessons (user_id, scheduled_date);

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.allowed_emails enable row level security;
alter table public.profiles enable row level security;
alter table public.courses enable row level security;
alter table public.lessons enable row level security;
alter table public.study_days enable row level security;

-- allowed_emails: no client access at all.
revoke all on public.allowed_emails from anon, authenticated;

-- Data API grants (RLS still applies row-by-row).
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.courses to authenticated;
grant select, insert, update, delete on public.lessons to authenticated;
grant select, insert, update, delete on public.study_days to authenticated;
revoke all on public.profiles, public.courses, public.lessons, public.study_days from anon;

create policy "profiles_select_own" on public.profiles
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "profiles_insert_own" on public.profiles
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "profiles_delete_own" on public.profiles
  for delete to authenticated using ((select auth.uid()) = user_id);

create policy "courses_select_own" on public.courses
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "courses_insert_own" on public.courses
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "courses_update_own" on public.courses
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "courses_delete_own" on public.courses
  for delete to authenticated using ((select auth.uid()) = user_id);

create policy "lessons_select_own" on public.lessons
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "lessons_insert_own" on public.lessons
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "lessons_update_own" on public.lessons
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "lessons_delete_own" on public.lessons
  for delete to authenticated using ((select auth.uid()) = user_id);

create policy "study_days_select_own" on public.study_days
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "study_days_insert_own" on public.study_days
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "study_days_delete_own" on public.study_days
  for delete to authenticated using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- Access control hook (FR-0): Supabase "Before User Created" auth hook.
-- Configure in Dashboard -> Authentication -> Hooks, or config.toml:
--   [auth.hook.before_user_created]
--   enabled = true
--   uri = "pg-functions://postgres/public/before_user_created"
-- ---------------------------------------------------------------------------

create or replace function public.before_user_created(event jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  user_email text := lower(coalesce(event -> 'user' ->> 'email', ''));
begin
  if user_email = '' or not exists (
    select 1 from public.allowed_emails where email = user_email
  ) then
    return jsonb_build_object(
      'error', jsonb_build_object(
        'http_code', 403,
        'message', 'This email is not on the invite list.'
      )
    );
  end if;
  return '{}'::jsonb;
end;
$$;

revoke all on function public.before_user_created(jsonb) from public, anon, authenticated;
grant execute on function public.before_user_created(jsonb) to supabase_auth_admin;

-- ---------------------------------------------------------------------------
-- Create a profile row for every new user (default UTC; client updates to
-- the browser's time zone after sign-in).
-- ---------------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (user_id, time_zone)
  values (new.id, 'UTC')
  on conflict (user_id) do nothing;
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
