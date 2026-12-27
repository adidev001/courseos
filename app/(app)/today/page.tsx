import Link from "next/link";
import { requireUser } from "@/lib/auth";
import {
  getCourses,
  getLessons,
  nextScheduledDate,
  overdueLessons,
  startNextLesson,
  todaysLessons,
} from "@/lib/data";
import { formatDayLabel, formatDuration, formatLongDate, formatMinutes, todayInTimeZone } from "@/lib/dates";
import { effectiveMinutes } from "@/lib/types";
import { StudyAnywayButton } from "@/components/StudyAnywayButton";
import { StudyReminder } from "@/components/StudyReminder";

function greetingFor(timeZone: string): string {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { timeZone, hour: "numeric", hour12: false }).format(new Date()),
  );
  if (hour < 5) return "Good evening";
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default async function TodayPage() {
  const { supabase, user, timeZone, displayName } = await requireUser();
  const [courses, lessons] = await Promise.all([
    getCourses(supabase, user.id),
    getLessons(supabase, user.id),
  ]);

  const today = todayInTimeZone(timeZone);
  const courseById = new Map(courses.map((c) => [c.id, c]));

  const todays = todaysLessons(lessons, today).sort((a, b) => a.position - b.position);
  const overdue = overdueLessons(lessons, today);
  const startNext = startNextLesson(lessons, courses, today);
  const nextDate = nextScheduledDate(lessons, today);

  const todayCourseIds = new Set(todays.map((l) => l.course_id));
  const todaysMinutes = todays.reduce((sum, l) => {
    const c = courseById.get(l.course_id);
    return sum + (c ? effectiveMinutes(l.duration_seconds, c.playback_speed) : 0);
  }, 0);
  const completedToday = lessons.filter(
    (l) => l.completed_at !== null && l.completed_at.slice(0, 10) === today,
  ).length;

  const totalLessons = lessons.length;
  const completedLessons = lessons.filter((l) => l.completed_at !== null).length;
  const remainingMinutes = lessons
    .filter((l) => l.completed_at === null)
    .reduce((sum, l) => {
      const c = courseById.get(l.course_id);
      return sum + (c ? effectiveMinutes(l.duration_seconds, c.playback_speed) : 0);
    }, 0);

  const overdueByCourse = new Map<string, number>();
  for (const l of overdue) {
    overdueByCourse.set(l.course_id, (overdueByCourse.get(l.course_id) ?? 0) + 1);
  }

  const firstName = displayName.trim().split(/\s+/)[0] || "there";

  const dailyTarget = courses.reduce((sum, c) => sum + (c.study_days.includes(new Date(`${today}T12:00:00Z`).getUTCDay()) ? c.daily_minutes : 0), 0);
  const overallPercent = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

  const { data: profileRow } = await supabase
    .from("profiles")
    .select("reminder_time")
    .eq("user_id", user.id)
    .maybeSingle();
  const reminderTime = (profileRow?.reminder_time as string | null) ?? "18:00";

  return (
    <div className="animate-rise">
      <header className="mb-7">
        <p className="eyebrow">{formatLongDate(today)}</p>
        <h1 className="font-display mt-2 text-4xl tracking-tight sm:text-5xl">
          {greetingFor(timeZone)}, {firstName}.
        </h1>
        <p className="mt-2 text-ink-soft">
          {courses.length === 0
            ? "Let's build your first study plan."
            : todays.length > 0
              ? "Here's what's on your plate today."
              : "It's a rest day. Enjoy it."}
        </p>
      </header>

      {courses.length === 0 ? (
        <div className="card card-elevated p-8 text-center">
          <p className="font-display text-2xl">Start with a playlist.</p>
          <p className="muted mx-auto mt-2 max-w-sm text-sm leading-relaxed">
            Paste a public YouTube playlist and tell CourseOS how much time you have each day.
            We&apos;ll turn it into a realistic plan.
          </p>
          <Link href="/courses" className="btn btn-primary btn-lg mt-6">
            Import a playlist
          </Link>
        </div>
      ) : (
        <>
          {/* Command center hero */}
          <section className="card card-elevated relative mb-6 overflow-hidden">
            <div className="grid gap-6 p-6 sm:grid-cols-[1.2fr_1fr] sm:p-8">
              <div>
                <p className="eyebrow">{todays.length > 0 ? "On the plate today" : "Rest day"}</p>
                <p className="font-display mt-2 text-5xl leading-none tracking-tight sm:text-6xl">
                  {todays.length > 0 ? formatMinutes(todaysMinutes) : "0m"}
                </p>
                <p className="mt-2 text-sm text-ink-soft">
                  {todays.length > 0
                    ? `${todays.length} lesson${todays.length === 1 ? "" : "s"} across ${todayCourseIds.size} course${todayCourseIds.size === 1 ? "" : "s"} · daily target ${formatMinutes(dailyTarget || todaysMinutes)}`
                    : nextDate
                      ? `Next study day: ${formatDayLabel(nextDate)}`
                      : "Nothing scheduled yet."}
                </p>

                <div className="mt-5 flex flex-wrap gap-2">
                  {startNext ? (
                    <Link href={`/player/${startNext.id}`} className="btn btn-primary btn-lg">
                      {startNext.last_position_seconds > 0 ? "Resume next lesson" : "Start next lesson"} →
                    </Link>
                  ) : nextDate ? (
                    <Link href="/courses" className="btn btn-secondary btn-lg">
                      View courses
                    </Link>
                  ) : null}
                  {overdue.length > 0 && (
                    <a href="#behind" className="btn btn-secondary btn-lg">
                      {overdue.length} overdue · recover
                    </a>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 self-center">
                <StatTile label="Completed" value={`${completedLessons}`} hint={`of ${totalLessons} lessons`} />
                <StatTile label="Done today" value={`${completedToday}`} hint={completedToday === 1 ? "lesson" : "lessons"} />
                <StatTile label="Remaining" value={formatMinutes(remainingMinutes)} hint="estimated study time" />
                <StatTile label="Progress" value={`${overallPercent}%`} hint="all courses" accent />
              </div>
            </div>
            <div className="border-t border-line bg-surface-2 px-6 py-4 sm:px-8">
              <div className="flex items-center justify-between text-xs font-medium text-muted">
                <span>Overall progress</span>
                <span>
                  {completedLessons} / {totalLessons} lessons
                </span>
              </div>
              <div className="progress mt-2">
                <span style={{ width: `${overallPercent}%` }} />
              </div>
            </div>
          </section>

          {/* Today's lessons */}
          <section className="mb-8">
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="text-lg font-semibold tracking-tight">Today&apos;s lessons</h2>
              {todays.length > 0 && (
                <span className="text-sm text-muted">{formatMinutes(todaysMinutes)} total</span>
              )}
            </div>

            {todays.length === 0 ? (
              <div className="card p-6">
                <p className="font-semibold">Rest day</p>
                <p className="muted mt-1 text-sm">
                  {nextDate ? `Next study day: ${formatDayLabel(nextDate)}.` : "Nothing scheduled yet."}
                </p>
                {nextDate && <StudyAnywayButton />}
              </div>
            ) : (
              <ul className="space-y-3">
                {todays.map((lesson, i) => {
                  const course = courseById.get(lesson.course_id);
                  if (!course) return null;
                  const minutes = effectiveMinutes(lesson.duration_seconds, course.playback_speed);
                  const resuming = lesson.last_position_seconds > 0;
                  return (
                    <li key={lesson.id} className="animate-rise" style={{ animationDelay: `${i * 50}ms` }}>
                      <div className="card card-interactive flex items-center gap-4 p-4 sm:p-5">
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-sm font-bold text-accent">
                          {lesson.position}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold">{lesson.title}</p>
                          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                            <span className="font-medium text-ink-soft">{course.title}</span>
                            <span aria-hidden="true">·</span>
                            <span>{formatMinutes(minutes)}</span>
                            {resuming && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>resume at {formatDuration(lesson.last_position_seconds)}</span>
                              </>
                            )}
                          </div>
                        </div>
                        <Link href={`/player/${lesson.id}`} className="btn btn-primary shrink-0">
                          {resuming ? "Resume" : "Start"}
                        </Link>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Overdue */}
          {overdue.length > 0 && (
            <section id="behind" className="card mb-8 border-warn/30 p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="eyebrow" style={{ color: "var(--warn)" }}>
                    Behind schedule
                  </p>
                  <h2 className="mt-1 text-lg font-semibold tracking-tight">Let&apos;s get you back on track.</h2>
                </div>
                <span className="badge badge-warn">{overdue.length} overdue</span>
              </div>
              <ul className="mt-4 divide-y divide-line">
                {[...overdueByCourse.entries()].map(([courseId, count]) => {
                  const course = courseById.get(courseId);
                  if (!course) return null;
                  return (
                    <li key={courseId} className="flex items-center justify-between gap-3 py-3 text-sm">
                      <span className="min-w-0 truncate font-medium">{course.title}</span>
                      <Link href={`/courses/${courseId}#shift`} className="btn btn-secondary btn-sm shrink-0">
                        {count} overdue · Shift Schedule
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          <section className="mb-8" aria-label="Reminder">
            <StudyReminder minutesToday={Math.round(todaysMinutes)} lessonCount={todays.length} reminderTime={reminderTime} />
          </section>
        </>
      )}
    </div>
  );
}

function StatTile({
  label,
  value,
  hint,
  accent = false,
}: {
  label: string;
  value: string;
  hint: string;
  accent?: boolean;
}) {
  return (
    <div className="rounded-xl border border-line bg-surface-2 p-4">
      <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">{label}</p>
      <p className={`font-display mt-1 text-3xl leading-none tracking-tight ${accent ? "text-accent" : ""}`}>
        {value}
      </p>
      <p className="mt-1.5 text-xs text-muted">{hint}</p>
    </div>
  );
}
