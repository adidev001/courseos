import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getCourses, getLessons, startNextLesson } from "@/lib/data";
import { todayInTimeZone } from "@/lib/dates";

/** FR-3 "study anyway": pull the next unfinished lesson forward to today. */
export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const { data: profile } = await supabase
    .from("profiles")
    .select("time_zone")
    .eq("user_id", user.id)
    .maybeSingle();
  const today = todayInTimeZone(profile?.time_zone ?? "UTC");

  const [courses, lessons] = await Promise.all([
    getCourses(supabase, user.id),
    getLessons(supabase, user.id),
  ]);

  // Next unfinished lesson: earliest scheduled date, oldest course, then position.
  const courseOrder = new Map(courses.map((c, i) => [c.id, i]));
  const next = lessons
    .filter((l) => l.completed_at === null && l.scheduled_date !== null && l.scheduled_date > today)
    .sort((a, b) => {
      if (a.scheduled_date! !== b.scheduled_date!) return a.scheduled_date! < b.scheduled_date! ? -1 : 1;
      const ca = courseOrder.get(a.course_id) ?? 999;
      const cb = courseOrder.get(b.course_id) ?? 999;
      if (ca !== cb) return ca - cb;
      return a.position - b.position;
    })[0];

  if (!next) {
    return NextResponse.json({ error: "Nothing scheduled ahead." }, { status: 400 });
  }

  const { error } = await supabase
    .from("lessons")
    .update({ scheduled_date: today })
    .eq("id", next.id)
    .eq("user_id", user.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  return NextResponse.json({ lessonId: next.id, scheduled_date: today });
}
