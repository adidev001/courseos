import { notFound } from "next/navigation";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getCourse, getCourseLessons } from "@/lib/data";
import { formatDayLabel, formatLongDate, formatMinutes, todayInTimeZone } from "@/lib/dates";
import { CourseSettingsForm } from "@/components/CourseSettingsForm";
import { ShiftSchedulePanel } from "@/components/ShiftSchedulePanel";
import { DeleteCourseButton } from "@/components/DeleteCourseButton";
import { CourseLessonsList } from "@/components/CourseLessonsList";
import { TargetDatePlanner } from "@/components/TargetDatePlanner";
import { effectiveMinutes } from "@/lib/types";

export default async function CourseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { supabase, user, timeZone } = await requireUser();
  const course = await getCourse(supabase, user.id, id);
  if (!course) notFound();

  const lessons = await getCourseLessons(supabase, user.id, id);
  const today = todayInTimeZone(timeZone);

  const completed = lessons.filter((l) => l.completed_at !== null);
  const unfinished = lessons.filter((l) => l.completed_at === null);
  const percent = lessons.length > 0 ? Math.round((completed.length / lessons.length) * 100) : 0;
  const finishDate =
    unfinished
      .map((l) => l.scheduled_date)
      .filter((d): d is string => d !== null)
      .sort()
      .at(-1) ?? null;
  const overdue = unfinished.filter((l) => l.scheduled_date !== null && l.scheduled_date < today);

  const totalEffective = lessons.reduce(
    (sum, l) => sum + effectiveMinutes(l.duration_seconds, course.playback_speed),
    0,
  );
  const remainingEffective = unfinished.reduce(
    (sum, l) => sum + effectiveMinutes(l.duration_seconds, course.playback_speed),
    0,
  );

  return (
    <div className="animate-rise">
      <Link href="/courses" className="btn btn-ghost btn-sm -ml-2 mb-4">
        ← All courses
      </Link>

      <header className="card card-elevated mb-6 p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="eyebrow">Course</p>
            <h1 className="font-display mt-2 text-3xl leading-tight tracking-tight sm:text-4xl">
              {course.title}
            </h1>
          </div>
          <span className={`badge ${completed.length === lessons.length && lessons.length > 0 ? "badge-success" : "badge-accent"}`}>
            {completed.length === lessons.length && lessons.length > 0 ? "Finished" : `${percent}% complete`}
          </span>
        </div>

        <div className="progress mt-6">
          <span style={{ width: `${percent}%` }} />
        </div>

        <dl className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">Lessons</dt>
            <dd className="mt-1 text-lg font-semibold">
              {completed.length} <span className="text-sm font-normal text-muted">/ {lessons.length}</span>
            </dd>
          </div>
          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">Finishes</dt>
            <dd className="mt-1 text-lg font-semibold">
              {finishDate ? formatDayLabel(finishDate) : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">Remaining</dt>
            <dd className="mt-1 text-lg font-semibold">{formatMinutes(remainingEffective)}</dd>
          </div>
          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">Total length</dt>
            <dd className="mt-1 text-lg font-semibold">{formatMinutes(totalEffective)}</dd>
          </div>
        </dl>

        {overdue.length > 0 && (
          <p className="mt-5 rounded-xl border border-warn/25 bg-warn-soft px-4 py-3 text-sm text-warn">
            {overdue.length} lesson{overdue.length === 1 ? " is" : "s are"} overdue. Use Shift Schedule below
            to recover without losing progress.
          </p>
        )}
      </header>

      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <section aria-labelledby="settings-heading">
          <h2 id="settings-heading" className="mb-3 text-lg font-semibold tracking-tight">
            Study plan
          </h2>
          <CourseSettingsForm
            courseId={course.id}
            today={today}
            initialStudyDays={course.study_days}
            initialDailyMinutes={course.daily_minutes}
            initialSpeed={course.playback_speed}
            unfinishedLessons={unfinished.map((l) => ({
              id: l.id,
              position: l.position,
              duration_seconds: l.duration_seconds,
            }))}
          />
        </section>

        <section id="shift" aria-labelledby="shift-heading" className="scroll-mt-24">
          <h2 id="shift-heading" className="mb-3 text-lg font-semibold tracking-tight">
            Shift Schedule
          </h2>
          <ShiftSchedulePanel
            courseId={course.id}
            today={today}
            overdueCount={overdue.length}
            finishDate={finishDate ? formatLongDate(finishDate) : null}
          />
        </section>
      </div>

      <section className="mt-8" aria-labelledby="target-heading">
        <h2 id="target-heading" className="mb-3 text-lg font-semibold tracking-tight">
          Deadline planner
        </h2>
        <TargetDatePlanner
          courseId={course.id}
          lessons={unfinished.map((l) => ({
            id: l.id,
            position: l.position,
            duration_seconds: l.duration_seconds,
          }))}
          studyDays={course.study_days}
          playbackSpeed={course.playback_speed}
          today={today}
        />
      </section>

      <section className="mt-8" aria-labelledby="lessons-heading">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 id="lessons-heading" className="text-lg font-semibold tracking-tight">
            Lessons
          </h2>
          <span className="text-sm text-muted">
            {completed.length} done · {unfinished.length} left
          </span>
        </div>
        <CourseLessonsList
          lessons={lessons.map((l) => ({
            id: l.id,
            position: l.position,
            title: l.title,
            duration_seconds: l.duration_seconds,
            scheduled_date: l.scheduled_date,
            completed_at: l.completed_at,
            bookmarked: l.bookmarked,
          }))}
          playbackSpeed={course.playback_speed}
          today={today}
        />
      </section>

      <section className="mt-8" aria-labelledby="danger-heading">
        <h2 id="danger-heading" className="mb-3 text-lg font-semibold tracking-tight">
          Danger zone
        </h2>
        <DeleteCourseButton courseId={course.id} title={course.title} />
      </section>
    </div>
  );
}
