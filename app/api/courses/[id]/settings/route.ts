import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { rescheduleUnfinished } from "@/lib/scheduler";
import { todayInTimeZone } from "@/lib/dates";
import { getCourse, getCourseLessons } from "@/lib/data";

/**
 * FR-2: changing settings reschedules only that course's unfinished lessons.
 * Also used by FR-6 Shift Schedule (same operation, from today).
 */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  let body: { study_days?: number[]; daily_minutes?: number; playback_speed?: number };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const course = await getCourse(supabase, user.id, id);
  if (!course) return NextResponse.json({ error: "Course not found" }, { status: 404 });

  const studyDays = Array.isArray(body.study_days) ? [...new Set(body.study_days)] : course.study_days;
  if (studyDays.length === 0 || studyDays.some((d) => !Number.isInteger(d) || d < 0 || d > 6)) {
    return NextResponse.json({ error: "Pick at least one study day." }, { status: 400 });
  }
  const dailyMinutes = Number(body.daily_minutes ?? course.daily_minutes);
  if (!Number.isFinite(dailyMinutes) || dailyMinutes < 1 || dailyMinutes > 1440) {
    return NextResponse.json({ error: "Daily minutes must be between 1 and 1440." }, { status: 400 });
  }
  const speed = Number(body.playback_speed ?? course.playback_speed);
  if (!Number.isFinite(speed) || speed < 0.25 || speed > 2) {
    return NextResponse.json({ error: "Playback speed must be between 0.25 and 2." }, { status: 400 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("time_zone")
    .eq("user_id", user.id)
    .maybeSingle();
  const today = todayInTimeZone(profile?.time_zone ?? "UTC");

  const lessons = await getCourseLessons(supabase, user.id, id);
  const result = rescheduleUnfinished(lessons, {
    study_days: studyDays,
    daily_minutes: Math.round(dailyMinutes),
    playback_speed: speed,
    startDate: today,
  });

  const { error: courseError } = await supabase
    .from("courses")
    .update({
      study_days: studyDays,
      daily_minutes: Math.round(dailyMinutes),
      playback_speed: speed,
    })
    .eq("id", id)
    .eq("user_id", user.id);
  if (courseError) return NextResponse.json({ error: courseError.message }, { status: 400 });

  for (const update of result.updates) {
    const { error } = await supabase
      .from("lessons")
      .update({ scheduled_date: update.scheduled_date })
      .eq("id", update.id)
      .eq("user_id", user.id)
      .is("completed_at", null);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ finishDate: result.finishDate, movedCount: result.updates.length });
}
