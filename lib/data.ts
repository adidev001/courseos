import type { SupabaseClient } from "@supabase/supabase-js";
import type { Course, Lesson } from "./types";

export async function getCourses(supabase: SupabaseClient, userId: string): Promise<Course[]> {
  const { data } = await supabase
    .from("courses")
    .select("*")
    .eq("user_id", userId)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });
  return (data ?? []) as Course[];
}

export async function getLessons(supabase: SupabaseClient, userId: string): Promise<Lesson[]> {
  const { data } = await supabase
    .from("lessons")
    .select("*")
    .eq("user_id", userId)
    .order("position", { ascending: true });
  return (data ?? []) as Lesson[];
}

export async function getCourse(supabase: SupabaseClient, userId: string, courseId: string): Promise<Course | null> {
  const { data } = await supabase
    .from("courses")
    .select("*")
    .eq("user_id", userId)
    .eq("id", courseId)
    .maybeSingle();
  return (data as Course) ?? null;
}

export async function getCourseLessons(supabase: SupabaseClient, userId: string, courseId: string): Promise<Lesson[]> {
  const { data } = await supabase
    .from("lessons")
    .select("*")
    .eq("user_id", userId)
    .eq("course_id", courseId)
    .order("position", { ascending: true });
  return (data ?? []) as Lesson[];
}

/** Dates (YYYY-MM-DD) on which playback was started, ascending. */
export async function getStudyDays(supabase: SupabaseClient, userId: string): Promise<string[]> {
  const { data } = await supabase
    .from("study_days")
    .select("date")
    .eq("user_id", userId)
    .order("date", { ascending: true });
  return ((data ?? []) as { date: string }[]).map((r) => r.date);
}

/** Notes keyed by lesson id for a user (or one lesson). */
export async function getLessonNotes(
  supabase: SupabaseClient,
  userId: string,
  lessonId?: string,
): Promise<Map<string, string>> {
  let query = supabase.from("lesson_notes").select("lesson_id, body").eq("user_id", userId);
  if (lessonId) query = query.eq("lesson_id", lessonId);
  const { data } = await query;
  return new Map(((data ?? []) as { lesson_id: string; body: string }[]).map((n) => [n.lesson_id, n.body]));
}

/** Lesson ids for today (scheduled today, unfinished) across all courses. */
export function todaysLessons(lessons: Lesson[], today: string): Lesson[] {
  return lessons.filter((l) => l.completed_at === null && l.scheduled_date === today);
}

export function overdueLessons(lessons: Lesson[], today: string): Lesson[] {
  return lessons.filter(
    (l) => l.completed_at === null && l.scheduled_date !== null && l.scheduled_date < today,
  );
}

/** FR-3 "Start Next": oldest course first, then lesson position. */
export function startNextLesson(
  lessons: Lesson[],
  courses: Course[],
  today: string,
): Lesson | null {
  const courseOrder = new Map(courses.map((c, i) => [c.id, i]));
  const candidates = lessons
    .filter((l) => l.completed_at === null && l.scheduled_date !== null && l.scheduled_date <= today)
    .sort((a, b) => {
      const ca = courseOrder.get(a.course_id) ?? 999;
      const cb = courseOrder.get(b.course_id) ?? 999;
      if (ca !== cb) return ca - cb;
      return a.position - b.position;
    });
  return candidates[0] ?? null;
}

/** Next scheduled date after today that has unfinished lessons. */
export function nextScheduledDate(lessons: Lesson[], today: string): string | null {
  const dates = lessons
    .filter((l) => l.completed_at === null && l.scheduled_date !== null && l.scheduled_date > today)
    .map((l) => l.scheduled_date!)
    .sort();
  return dates[0] ?? null;
}
