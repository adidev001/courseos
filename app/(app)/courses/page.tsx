import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getCourses, getLessons } from "@/lib/data";
import { formatDayLabel, formatMinutes, todayInTimeZone } from "@/lib/dates";
import { AddCourseForm } from "@/components/AddCourseForm";
import { CourseReorderControls } from "@/components/CourseReorderControls";
import { MAX_COURSES_PER_USER, effectiveMinutes } from "@/lib/types";

export default async function CoursesPage() {
  const { supabase, user, timeZone } = await requireUser();
  const [courses, lessons] = await Promise.all([
    getCourses(supabase, user.id),
    getLessons(supabase, user.id),
  ]);
  const today = todayInTimeZone(timeZone);

  return (
    <div className="animate-rise">
      <header className="mb-7 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Your playlists</p>
          <h1 className="font-display mt-2 text-4xl tracking-tight sm:text-5xl">Courses</h1>
        </div>
        <span className="badge badge-muted mb-1.5">
          {courses.length} of {MAX_COURSES_PER_USER} courses
        </span>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_380px] lg:items-start">
        <div className="min-w-0">
          {courses.length > 0 ? (
            <ul className="space-y-4">
              {courses.map((course, index) => {
                const courseLessons = lessons.filter((l) => l.course_id === course.id);
                const completed = courseLessons.filter((l) => l.completed_at !== null).length;
                const total = courseLessons.length;
                const unfinishedDates = courseLessons
                  .filter((l) => l.completed_at === null && l.scheduled_date !== null)
                  .map((l) => l.scheduled_date!)
                  .sort();
                const finishDate = unfinishedDates.length > 0 ? unfinishedDates[unfinishedDates.length - 1] : null;
                const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
                const totalMinutes = courseLessons.reduce(
                  (sum, l) => sum + effectiveMinutes(l.duration_seconds, course.playback_speed),
                  0,
                );
                const isFinished = completed === total && total > 0;
                const nextLesson = courseLessons.find((l) => l.completed_at === null) ?? null;

                return (
                  <li key={course.id} className="animate-rise" style={{ animationDelay: `${index * 50}ms` }}>
                    <article className="card card-interactive p-5 sm:p-6">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="eyebrow">Playlist {String(index + 1).padStart(2, "0")}</p>
                          <Link
                            href={`/courses/${course.id}`}
                            className="mt-1 block text-lg font-semibold leading-snug tracking-tight hover:text-accent"
                          >
                            {course.title}
                          </Link>
                        </div>
                        <span className={`badge shrink-0 ${isFinished ? "badge-success" : "badge-accent"}`}>
                          {isFinished ? "Finished" : `${percent}%`}
                        </span>
                      </div>

                      <div className="progress mt-4">
                        <span style={{ width: `${percent}%` }} />
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                        <span>
                          {completed} / {total} lessons
                        </span>
                        <span>{finishDate ? `Finishes ${formatDayLabel(finishDate)}` : "Complete"}</span>
                        <span>
                          {formatMinutes(course.daily_minutes)}/day · {course.playback_speed}x
                        </span>
                        <span>{formatMinutes(totalMinutes)} total</span>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center gap-2">
                        {nextLesson && !isFinished && (
                          <Link href={`/player/${nextLesson.id}`} className="btn btn-primary btn-sm">
                            {nextLesson.last_position_seconds > 0 ? "Resume" : "Start next"}
                          </Link>
                        )}
                        <Link href={`/courses/${course.id}`} className="btn btn-secondary btn-sm">
                          Manage course
                        </Link>
                        {!isFinished && (
                          <Link href={`/courses/${course.id}#shift`} className="btn btn-ghost btn-sm">
                            Shift Schedule
                          </Link>
                        )}
                        <span className="ml-auto">
                          <CourseReorderControls
                            courseId={course.id}
                            order={courses.map((c) => c.id)}
                            index={index}
                          />
                        </span>
                      </div>
                    </article>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="card p-8 text-center">
              <p className="font-display text-2xl">No courses yet.</p>
              <p className="muted mx-auto mt-2 max-w-sm text-sm leading-relaxed">
                Paste a public YouTube playlist to build your first study plan. You can have up
                to five courses at a time.
              </p>
            </div>
          )}
        </div>

        <aside className="lg:sticky lg:top-8">
          {courses.length < MAX_COURSES_PER_USER ? (
            <AddCourseForm today={today} />
          ) : (
            <div className="card p-5 text-sm text-muted">
              You&apos;ve reached the 5-course limit. Delete a course to add another.
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
