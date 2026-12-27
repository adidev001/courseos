import { requireUser } from "@/lib/auth";
import { getCourses, getLessons, getStudyDays } from "@/lib/data";
import { formatDayLabel, formatMinutes, todayInTimeZone } from "@/lib/dates";
import { computeStats } from "@/lib/stats";
import { StudyHeatmap } from "@/components/StudyHeatmap";
import { ShareProgressButton } from "@/components/ShareProgressButton";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export default async function StatsPage() {
  const { supabase, user, timeZone, displayName } = await requireUser();
  const [courses, lessons, studyDays] = await Promise.all([
    getCourses(supabase, user.id),
    getLessons(supabase, user.id),
    getStudyDays(supabase, user.id),
  ]);
  const today = todayInTimeZone(timeZone);
  const s = computeStats(courses, lessons, studyDays, timeZone, today);
  const percent = s.totalLessons > 0 ? Math.round((s.completedLessons / s.totalLessons) * 100) : 0;
  const maxWeekMinutes = Math.max(1, ...s.weekly.map((w) => w.minutes));
  const upcomingFinish =
    lessons
      .filter((l) => l.completed_at === null && l.scheduled_date)
      .map((l) => l.scheduled_date!)
      .sort()
      .at(-1) ?? null;

  return (
    <div className="animate-rise">
      <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Your progress</p>
          <h1 className="font-display mt-2 text-4xl tracking-tight sm:text-5xl">Stats</h1>
          <p className="mt-2 text-ink-soft">A read-only look at how your studying is going.</p>
        </div>
        <ShareProgressButton
          name={displayName}
          percent={percent}
          completedLessons={s.completedLessons}
          totalLessons={s.totalLessons}
          currentStreak={s.currentStreak}
          studyDays={s.studyDays}
          finishDate={upcomingFinish}
        />
      </header>

      <section className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Key numbers">
        <Stat label="Lessons done" value={`${s.completedLessons}`} hint={`of ${s.totalLessons} · ${percent}%`} accent />
        <Stat label="Study time" value={formatMinutes(s.completedMinutes)} hint="completed lessons" />
        <Stat label="Current streak" value={`${s.currentStreak}d`} hint={`best ${s.bestStreak}d`} />
        <Stat label="Study days" value={`${s.studyDays}`} hint="days played" />
      </section>

      <section className="mb-6 grid gap-4 lg:grid-cols-[1fr_1fr]">
        <div className="card p-6">
          <p className="eyebrow">Last 12 weeks</p>
          <div className="mt-4">
            <StudyHeatmap studyDays={studyDays} today={today} />
          </div>
        </div>
        <div className="card p-6">
          <p className="eyebrow">By week</p>
          <div className="mt-4 space-y-2.5">
            {s.weekly.map((w) => (
              <div key={w.weekStart} className="flex items-center gap-3 text-xs">
                <span className="w-20 shrink-0 text-muted">{formatDayLabel(w.weekStart)}</span>
                <div className="h-2.5 flex-1 overflow-hidden rounded-full" style={{ background: "var(--track)" }}>
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.round((w.minutes / maxWeekMinutes) * 100)}%`,
                      background: "var(--accent)",
                    }}
                  />
                </div>
                <span className="w-20 shrink-0 text-right text-muted">
                  {formatMinutes(w.minutes)} · {w.completedLessons}l
                </span>
              </div>
            ))}
          </div>
          <p className="muted mt-4 text-xs">Minutes are based on completed lesson durations.</p>
        </div>
      </section>

      <section className="card p-6" aria-label="Details">
        <p className="eyebrow">Details</p>
        <dl className="mt-4 grid grid-cols-2 gap-4 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs text-muted">Courses finished</dt>
            <dd className="mt-0.5 font-semibold">
              {s.completedCourses} / {s.totalCourses}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Remaining study time</dt>
            <dd className="mt-0.5 font-semibold">{formatMinutes(s.remainingMinutes)}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Most productive day</dt>
            <dd className="mt-0.5 font-semibold">
              {s.mostProductiveWeekday !== null ? WEEKDAYS[s.mostProductiveWeekday] : "—"}
            </dd>
          </div>
        </dl>
      </section>
    </div>
  );
}

function Stat({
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
    <div className="card p-5">
      <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">{label}</p>
      <p className={`font-display mt-1.5 text-3xl leading-none tracking-tight ${accent ? "text-accent" : ""}`}>
        {value}
      </p>
      <p className="mt-1.5 text-xs text-muted">{hint}</p>
    </div>
  );
}
