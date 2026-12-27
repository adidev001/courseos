import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getCourse, getCourseLessons, getLessonNotes } from "@/lib/data";
import { todayInTimeZone } from "@/lib/dates";
import { PlayerClient } from "@/components/PlayerClient";
import { LessonNotes } from "@/components/LessonNotes";

export default async function PlayerPage({ params }: { params: Promise<{ lessonId: string }> }) {
  const { lessonId } = await params;
  const { supabase, user, timeZone } = await requireUser();

  const { data: lesson } = await supabase
    .from("lessons")
    .select("*")
    .eq("id", lessonId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!lesson) notFound();

  const course = await getCourse(supabase, user.id, lesson.course_id);
  if (!course) notFound();

  const lessons = await getCourseLessons(supabase, user.id, course.id);
  const nextLesson = lessons.find((l) => l.position > lesson.position && l.completed_at === null) ?? null;
  const today = todayInTimeZone(timeZone);
  const notes = await getLessonNotes(supabase, user.id, lesson.id);
  const noteBody = notes.get(lesson.id) ?? "";

  return (
    <>
      <PlayerClient
        lesson={{
          id: lesson.id,
          youtube_video_id: lesson.youtube_video_id,
          title: lesson.title,
          position: lesson.position,
          last_position_seconds: lesson.last_position_seconds,
          completed_at: lesson.completed_at,
          made_for_kids: lesson.made_for_kids,
          scheduled_date: lesson.scheduled_date,
          duration_seconds: lesson.duration_seconds,
          bookmarked: lesson.bookmarked,
        }}
        course={{ id: course.id, title: course.title, playback_speed: course.playback_speed }}
        nextLessonId={nextLesson?.id ?? null}
        playlist={lessons.map((l) => ({
          id: l.id,
          position: l.position,
          title: l.title,
          duration_seconds: l.duration_seconds,
          completed: l.completed_at !== null,
          last_position_seconds: l.last_position_seconds,
        }))}
        completedCount={lessons.filter((l) => l.completed_at !== null).length}
        today={today}
      />
      <div className="mt-6 lg:max-w-[calc(100%-324px)]">
        <LessonNotes lessonId={lesson.id} initialBody={noteBody} />
      </div>
    </>
  );
}
