import type { SupabaseClient } from "@supabase/supabase-js";
import type { Course, Lesson } from "./types";

export async function getCourses(supabase: SupabaseClient, userId: string): Promise<Course[]> {
  const { data } = await supabase
    .from("courses")
    .select("*")
    .eq("user_id", userId)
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
