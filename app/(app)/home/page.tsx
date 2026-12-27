import Link from "next/link";
import { requireUser } from "@/lib/auth";
import {
  getCourses,
  getLessons,
  getStudyDays,
  nextScheduledDate,
  overdueLessons,
  startNextLesson,
  todaysLessons,
} from "@/lib/data";
import { formatDayLabel, formatLongDate, formatMinutes, todayInTimeZone } from "@/lib/dates";
import { effectiveMinutes } from "@/lib/types";
import { computeStreaks } from "@/lib/stats";
import { StudyHeatmap } from "@/components/StudyHeatmap";

export default async function HomePage() {
  const { supabase, user, timeZone, displayName } = await requireUser();
  const [courses, lessons, studyDays] = await Promise.all([
    getCourses(supabase, user.id),
    getLessons(supabase, user.id),
    getStudyDays(supabase, user.id),
  ]);

  const today = todayInTimeZone(timeZone);
  const streaks = computeStreaks(studyDays, today);
  const courseById = new Map(courses.map((c) => [c.id, c]));
  const todays = todaysLessons(lessons, today);
  const overdue = overdueLessons(lessons, today);
  const next = startNextLesson(lessons, courses, today);
  const nextDate = nextScheduledDate(lessons, today);

  const todaysMinutes = todays.reduce((sum, l) => {
    const c = courseById.get(l.course_id);
    return sum + (c ? effectiveMinutes(l.duration_seconds, c.playback_speed) : 0);
  }, 0);

  const totalLessons = lessons.length;
  const completedLessons = lessons.filter((l) => l.completed_at !== null).length;
  const overallPercent = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;
  const remainingMinutes = lessons
    .filter((l) => l.completed_at === null)
    .reduce((sum, l) => {
      const c = courseById.get(l.course_id);
      return sum + (c ? effectiveMinutes(l.duration_seconds, c.playback_speed) : 0);
    }, 0);

  const firstName = displayName.trim().split(/\s+/)[0] || "there";

  return (
    <div className="animate-rise">
      {/* Hero */}
      <section className="card card-elevated relative overflow-hidden p-7 sm:p-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full"
          style={{ background: "radial-gradient(circle, rgba(200,69,31,0.16), transparent 70%)" }}
        />
        <div className="relative max-w-2xl">
          <p className="eyebrow">{formatLongDate(today)}</p>
          <h1 className="font-display mt-3 text-4xl leading-[1.05] tracking-tight sm:text-5xl">
            Welcome back, {firstName}.
          </h1>
          <p className="mt-3 max-w-lg text-base leading-relaxed text-ink-soft sm:text-lg">
            {courses.length === 0
              ? "Paste a playlist, set your daily time, and show up and finish."
              : todays.length > 0
                ? `${formatMinutes(todaysMinutes)} of study planned today. One lesson at a time.`
                : nextDate
                  ? `Rest day today. Your next study day is ${formatDayLabel(nextDate)}.`
                  : "Everything is complete. Import another playlist to keep going."}
          </p>

          <div className="mt-7 flex flex-wrap gap-2">
            {next ? (
              <Link href={`/player/${next.id}`} className="btn btn-primary btn-lg">
                {next.last_position_seconds > 0 ? "Resume next lesson" : "Start next lesson"} →
              </Link>
            ) : (
              <Link href="/courses" className="btn btn-primary btn-lg">
                Import a playlist
              </Link>
            )}
            <Link href="/today" className="btn btn-secondary btn-lg">
              Open Today
            </Link>
          </div>
        </div>
      </section>

      {/* Snapshot */}
      <section className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="At a glance">
        <Stat label="Courses" value={String(courses.length)} hint={courses.length === 1 ? "playlist" : "playlists"} />
        <Stat
          label="Today"
          value={todays.length > 0 ? formatMinutes(todaysMinutes) : "Rest"}
          hint={
            todays.length > 0
              ? `${todays.length} lesson${todays.length === 1 ? "" : "s"}`
              : nextDate
                ? `next ${formatDayLabel(nextDate)}`
                : "no plan yet"
          }
        />
        <Stat label="Progress" value={`${overallPercent}%`} hint={`${completedLessons} of ${totalLessons} lessons`} accent />
        <Stat
          label="Overdue"
          value={String(overdue.length)}
          hint={overdue.length > 0 ? "recover in Shift Schedule" : "all caught up"}
          warn={overdue.length > 0}
        />
      </section>

      {remainingMinutes > 0 && (
        <p className="muted mt-4 text-sm">
          About {formatMinutes(remainingMinutes)} of study left across your unfinished lessons.
        </p>
      )}

      {/* Streak + heatmap */}
      <section className="mt-8 grid gap-4 lg:grid-cols-[280px_1fr]" aria-label="Study activity">
        <div className="card p-6">
          <p className="eyebrow">Streak</p>
          <div className="mt-2 flex items-end gap-2">
            <span className="font-display text-5xl leading-none tracking-tight text-accent">
              {streaks.current}
            </span>
            <span className="muted mb-1 text-sm">
              day{streaks.current === 1 ? "" : "s"} in a row
            </span>
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-xs text-muted">Best streak</dt>
              <dd className="mt-0.5 font-semibold">{streaks.best} days</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Study days</dt>
              <dd className="mt-0.5 font-semibold">{streaks.totalDays}</dd>
            </div>
          </dl>
          <p className="muted mt-4 text-xs leading-relaxed">
            A study day counts the moment you start playing a lesson.
          </p>
        </div>
        <div className="card p-6">
          <p className="eyebrow">Last 12 weeks</p>
          <div className="mt-4">
            <StudyHeatmap studyDays={studyDays} today={today} />
          </div>
        </div>
      </section>

      {/* Sections */}
      <section className="mt-8 grid gap-4 sm:grid-cols-2" aria-label="Explore">
        <Link href="/today" className="card card-interactive p-6">
          <p className="eyebrow">Today</p>
          <h2 className="mt-2 text-lg font-semibold tracking-tight">What to do today</h2>
          <p className="muted mt-1.5 text-sm leading-relaxed">
            Today&apos;s lessons, overdue counts and one clear next action.
          </p>
        </Link>
        <Link href="/agenda" className="card card-interactive p-6">
          <p className="eyebrow">Agenda</p>
          <h2 className="mt-2 text-lg font-semibold tracking-tight">The next seven days</h2>
          <p className="muted mt-1.5 text-sm leading-relaxed">
            A read-only look ahead: study days, rest days and daily minutes.
          </p>
        </Link>
        <Link href="/courses" className="card card-interactive p-6">
          <p className="eyebrow">Courses</p>
          <h2 className="mt-2 text-lg font-semibold tracking-tight">Your playlists</h2>
          <p className="muted mt-1.5 text-sm leading-relaxed">
            Progress, finish dates, study settings and Shift Schedule.
          </p>
        </Link>
        <Link href="/settings" className="card card-interactive p-6">
          <p className="eyebrow">Settings</p>
          <h2 className="mt-2 text-lg font-semibold tracking-tight">Account &amp; time zone</h2>
          <p className="muted mt-1.5 truncate text-sm">{user.email}</p>
        </Link>
      </section>
    </div>
  );
}

function Stat({
  label,
  value,
  hint,
  accent = false,
  warn = false,
}: {
  label: string;
  value: string;
  hint: string;
  accent?: boolean;
  warn?: boolean;
}) {
  return (
    <div className="card p-5">
      <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">{label}</p>
      <p
        className={`font-display mt-1.5 text-3xl leading-none tracking-tight ${
          warn ? "text-warn" : accent ? "text-accent" : "text-ink"
        }`}
      >
        {value}
      </p>
      <p className="mt-1.5 text-xs text-muted">{hint}</p>
    </div>
  );
}
