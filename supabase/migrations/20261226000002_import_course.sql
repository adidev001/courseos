-- FR-1: atomic playlist import. Either the course and all lessons are saved,
-- or nothing is (a failed import saves nothing).
-- Runs as the calling user (SECURITY INVOKER) so RLS applies.
create or replace function public.import_course(
  p_youtube_playlist_id text,
  p_title text,
  p_study_days smallint[],
  p_daily_minutes int,
  p_playback_speed numeric,
  p_lessons jsonb
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_course_id uuid;
  v_lesson_count int := jsonb_array_length(p_lessons);
begin
  if v_user_id is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  -- Limits are enforced on the server (FR-1, NFR).
  if v_lesson_count = 0 then
    raise exception 'playlist has no importable lessons' using errcode = 'P0001';
  end if;
  if v_lesson_count > 500 then
    raise exception 'playlist has more than 500 videos' using errcode = 'P0001';
  end if;
  if (select count(*) from public.courses where user_id = v_user_id) >= 5 then
    raise exception 'course limit reached (5)' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from public.courses
    where user_id = v_user_id and youtube_playlist_id = p_youtube_playlist_id
  ) then
    raise exception 'course already imported' using errcode = '23505';
  end if;

  insert into public.courses (
    user_id, youtube_playlist_id, title, study_days, daily_minutes, playback_speed
  )
  values (
    v_user_id, p_youtube_playlist_id, p_title, p_study_days, p_daily_minutes, p_playback_speed
  )
  returning id into v_course_id;

  insert into public.lessons (
    course_id, user_id, youtube_video_id, title, position, duration_seconds, made_for_kids
  )
  select
    v_course_id,
    v_user_id,
    l ->> 'youtube_video_id',
    l ->> 'title',
    (l ->> 'position')::int,
    (l ->> 'duration_seconds')::int,
    (l ->> 'made_for_kids')::boolean
  from jsonb_array_elements(p_lessons) as l;

  return v_course_id;
end;
$$;

revoke all on function public.import_course(text, text, smallint[], int, numeric, jsonb) from public, anon;
grant execute on function public.import_course(text, text, smallint[], int, numeric, jsonb) to authenticated;
