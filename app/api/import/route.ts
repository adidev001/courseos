import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { importPlaylist, parsePlaylistId, YouTubeError } from "@/lib/youtube";
import { scheduleLessons } from "@/lib/scheduler";
import { todayInTimeZone } from "@/lib/dates";
import { MAX_COURSES_PER_USER, MAX_VIDEOS_PER_PLAYLIST } from "@/lib/types";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  let body: {
    playlist?: string;
    study_days?: number[];
    daily_minutes?: number;
    playback_speed?: number;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const playlistId = parsePlaylistId(body.playlist ?? "");
  if (!playlistId) {
    return NextResponse.json({ error: "That doesn't look like a YouTube playlist link or ID." }, { status: 400 });
  }

  const studyDays = Array.isArray(body.study_days) ? [...new Set(body.study_days)] : [];
  if (studyDays.length === 0 || studyDays.some((d) => !Number.isInteger(d) || d < 0 || d > 6)) {
    return NextResponse.json({ error: "Pick at least one study day." }, { status: 400 });
  }
  const dailyMinutes = Number(body.daily_minutes);
  if (!Number.isFinite(dailyMinutes) || dailyMinutes < 1 || dailyMinutes > 1440) {
    return NextResponse.json({ error: "Daily minutes must be between 1 and 1440." }, { status: 400 });
  }
  const speed = Number(body.playback_speed ?? 1);
  if (!Number.isFinite(speed) || speed < 0.25 || speed > 2) {
    return NextResponse.json({ error: "Playback speed must be between 0.25 and 2." }, { status: 400 });
  }

  // Pre-checks (also enforced in the DB function).
  const { count: courseCount } = await supabase
    .from("courses")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id);
  if ((courseCount ?? 0) >= MAX_COURSES_PER_USER) {
    return NextResponse.json({ error: "You've reached the 5-course limit." }, { status: 400 });
  }

  const { data: existing } = await supabase
    .from("courses")
    .select("id")
    .eq("user_id", user.id)
    .eq("youtube_playlist_id", playlistId)
    .maybeSingle();
  if (existing) {
    return NextResponse.json({ error: "You already have this playlist." }, { status: 400 });
  }

  let imported;
  try {
    imported = await importPlaylist(playlistId);
  } catch (e) {
    if (e instanceof YouTubeError) {
      const status = e.code === "quota" ? 503 : e.code === "unknown" ? 502 : 400;
      return NextResponse.json({ error: e.message }, { status });
    }
    return NextResponse.json({ error: "Could not reach YouTube. Try again." }, { status: 502 });
  }

  if (imported.lessons.length === 0) {
    return NextResponse.json(
      { error: "No importable videos found in this playlist.", skipped: imported.skippedCount },
      { status: 400 },
    );
  }
  if (imported.lessons.length > MAX_VIDEOS_PER_PLAYLIST) {
    return NextResponse.json(
      { error: `This playlist has ${imported.lessons.length} videos. The limit is 500.` },
      { status: 400 },
    );
  }

  // Save atomically (all or nothing).
  const { data: courseId, error: rpcError } = await supabase.rpc("import_course", {
    p_youtube_playlist_id: playlistId,
    p_title: imported.playlist.title,
    p_study_days: studyDays,
    p_daily_minutes: Math.round(dailyMinutes),
    p_playback_speed: speed,
    p_lessons: imported.lessons,
  });

  if (rpcError || !courseId) {
    const msg = rpcError?.message ?? "Import failed";
    const status = rpcError?.code === "23505" ? 409 : 400;
    return NextResponse.json({ error: msg }, { status });
  }

  // Schedule lessons from today in the user's time zone.
  const { data: profile } = await supabase
    .from("profiles")
    .select("time_zone")
    .eq("user_id", user.id)
    .maybeSingle();
  const today = todayInTimeZone(profile?.time_zone ?? "UTC");

  const schedule = scheduleLessons(
    imported.lessons.map((l) => ({ id: String(l.position), position: l.position, duration_seconds: l.duration_seconds })),
    { study_days: studyDays, daily_minutes: Math.round(dailyMinutes), playback_speed: speed, startDate: today },
  );

  const { data: savedLessons } = await supabase
    .from("lessons")
    .select("id, position")
    .eq("course_id", courseId)
    .eq("user_id", user.id);

  if (savedLessons) {
    const updates = savedLessons
      .map((l) => ({ id: l.id, scheduled_date: schedule.dates.get(String(l.position)) }))
      .filter((u): u is { id: string; scheduled_date: string } => !!u.scheduled_date);
    await Promise.all(
      updates.map((u) =>
        supabase.from("lessons").update({ scheduled_date: u.scheduled_date }).eq("id", u.id).eq("user_id", user.id),
      ),
    );
  }

  return NextResponse.json({
    courseId,
    title: imported.playlist.title,
    lessonCount: imported.lessons.length,
    skippedCount: imported.skippedCount,
    finishDate: schedule.finishDate,
  });
}
