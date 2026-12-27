-- DB-backed in-scope features:
--  - course sort order (reorder/pin)
--  - lesson bookmarks
--  - per-lesson notes
--  - reminder time on profile
-- All tables/columns keep the same owner-only RLS model.

alter table public.courses
  add column if not exists sort_order int not null default 0;

alter table public.lessons
  add column if not exists bookmarked boolean not null default false;

alter table public.profiles
  add column if not exists reminder_time text
    check (reminder_time is null or reminder_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');

create table if not exists public.lesson_notes (
  user_id uuid not null references auth.users on delete cascade,
  lesson_id uuid not null references public.lessons on delete cascade,
  body text not null default '',
  updated_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

alter table public.lesson_notes enable row level security;

revoke all on public.lesson_notes from anon;
grant select, insert, update, delete on public.lesson_notes to authenticated;

create policy "lesson_notes_select_own" on public.lesson_notes
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "lesson_notes_insert_own" on public.lesson_notes
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "lesson_notes_update_own" on public.lesson_notes
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "lesson_notes_delete_own" on public.lesson_notes
  for delete to authenticated using ((select auth.uid()) = user_id);
