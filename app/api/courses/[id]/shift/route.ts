import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { rescheduleUnfinished } from "@/lib/scheduler";
import { todayInTimeZone } from "@/lib/dates";
import { getCourse, getCourseLessons } from "@/lib/data";
import type { Course, Lesson } from "@/lib/types";

async function loadContext(courseId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: NextResponse.json({ error: "Not signed in" }, { status: 401 }) };

  const course = await getCourse(supabase, user.id, courseId);
  if (!course) return { error: NextResponse.json({ error: "Course not found" }, { status: 404 }) };

  const lessons = await getCourseLessons(supabase, user.id, courseId);
  const { data: profile } = await supabase
    .from("profiles")
    .select("time_zone")
    .eq("user_id", user.id)
    .maybeSingle();
  const today = todayInTimeZone(profile?.time_zone ?? "UTC");

  return { supabase, user, course, lessons, today };
}

function computeShift(course: Course, lessons: Lesson[], today: string) {
  return rescheduleUnfinished(lessons, {
    study_days: course.study_days,
    daily_minutes: course.daily_minutes,
    playback_speed: course.playback_speed,
    startDate: today,
  });
}

/** FR-6 preview: old and new finish dates before applying. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const ctx = await loadContext(id);
  if ("error" in ctx) return ctx.error;
  const { course, lessons, today } = ctx;

  const shift = computeShift(course, lessons, today);
  return NextResponse.json({
    oldFinishDate: shift.oldFinishDate,
    newFinishDate: shift.finishDate,
    movedCount: shift.updates.length,
  });
}

/** FR-6 apply: reschedule one course's unfinished lessons from today. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const ctx = await loadContext(id);
  if ("error" in ctx) return ctx.error;
  const { supabase, user, course, lessons, today } = ctx;

  const shift = computeShift(course, lessons, today);

  for (const update of shift.updates) {
    const { error } = await supabase
      .from("lessons")
      .update({ scheduled_date: update.scheduled_date })
      .eq("id", update.id)
      .eq("user_id", user.id)
      .is("completed_at", null);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({
    oldFinishDate: shift.oldFinishDate,
    newFinishDate: shift.finishDate,
    movedCount: shift.updates.length,
  });
}
