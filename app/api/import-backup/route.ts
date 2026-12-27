import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { Backup } from "@/lib/export";

interface RestoreResult {
  restoredCourses: number;
  skippedCourses: number;
  restoredLessons: number;
}

/**
 * Restore a JSON backup into the signed-in account.
 * Only adds courses that don't exist yet (matched by playlist id); existing
 * courses are left untouched. Completed lessons are matched by position and
 * only filled in when they're not already complete.
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  let backup: Backup;
  try {
    backup = (await request.json()) as Backup;
  } catch {
    return NextResponse.json({ error: "Invalid backup file" }, { status: 400 });
  }
  if (!backup || backup.format !== "courseos-backup" || !Array.isArray(backup.courses)) {
    return NextResponse.json({ error: "Not a CourseOS backup file" }, { status: 400 });
  }

  const { count: existingCount } = await supabase
    .from("courses")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id);
  let slots = Math.max(0, 5 - (existingCount ?? 0));

  const result: RestoreResult = { restoredCourses: 0, skippedCourses: 0, restoredLessons: 0 };

  for (const c of backup.courses) {
    if (slots <= 0) {
      result.skippedCourses += 1;
      continue;
    }
    const { data: existing } = await supabase
      .from("courses")
      .select("id")
      .eq("user_id", user.id)
      .eq("youtube_playlist_id", c.youtube_playlist_id)
      .maybeSingle();
    if (existing) {
      result.skippedCourses += 1;
      continue;
    }
    if (!Array.isArray(c.lessons) || c.lessons.length === 0) {
      result.skippedCourses += 1;
      continue;
    }

    const { data: created, error } = await supabase
      .from("courses")
      .insert({
        user_id: user.id,
        youtube_playlist_id: c.youtube_playlist_id,
        title: c.title,
        study_days: c.study_days,
        daily_minutes: c.daily_minutes,
        playback_speed: c.playback_speed,
      })
      .select("id")
      .single();
    if (error || !created) {
      result.skippedCourses += 1;
      continue;
    }
    slots -= 1;
    result.restoredCourses += 1;

    const rows = c.lessons.map((l) => ({
      course_id: created.id,
      user_id: user.id,
      youtube_video_id: l.youtube_video_id,
      title: l.title,
      position: l.position,
      duration_seconds: l.duration_seconds,
      made_for_kids: l.made_for_kids,
      scheduled_date: l.scheduled_date,
      last_position_seconds: l.last_position_seconds,
      completed_at: l.completed_at,
    }));
    const { error: lessonError } = await supabase.from("lessons").insert(rows);
    if (lessonError) {
      await supabase.from("courses").delete().eq("id", created.id).eq("user_id", user.id);
      result.restoredCourses -= 1;
      result.skippedCourses += 1;
      continue;
    }
    result.restoredLessons += rows.length;
  }

  // Study days are additive and idempotent.
  if (Array.isArray(backup.study_days) && backup.study_days.length > 0) {
    await supabase
      .from("study_days")
      .upsert(
        backup.study_days.map((date) => ({ user_id: user.id, date })),
        { onConflict: "user_id,date" },
      );
  }

  return NextResponse.json({ ok: true, ...result });
}
