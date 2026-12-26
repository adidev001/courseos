import { requireUser } from "@/lib/auth";
import { getCourses, getLessons } from "@/lib/data";
import { addDays, formatMinutes, todayInTimeZone, weekday } from "@/lib/dates";
import { effectiveMinutes } from "@/lib/types";

const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function dayHeading(date: string): { weekday: string; day: string; month: string } {
  const [y, m, d] = date.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d, 12));
  return {
    weekday: WEEKDAY_SHORT[utc.getUTCDay()],
    day: String(d),
    month: new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" }).format(utc),
  };
}

export default async function AgendaPage() {
  const { supabase, user, timeZone } = await requireUser();
  const [courses, lessons] = await Promise.all([
    getCourses(supabase, user.id),
    getLessons(supabase, user.id),
  ]);

  const today = todayInTimeZone(timeZone);
  const courseById = new Map(courses.map((c) => [c.id, c]));
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i));

  const dayData = days.map((date) => {
    const dayLessons = lessons
      .filter((l) => l.completed_at === null && l.scheduled_date === date)
      .sort((a, b) => a.position - b.position);
    const total = dayLessons.reduce((sum, l) => {
      const c = courseById.get(l.course_id);
      return sum + (c ? effectiveMinutes(l.duration_seconds, c.playback_speed) : 0);
    }, 0);
    return { date, dayLessons, total };
  });

  const maxMinutes = Math.max(1, ...dayData.map((d) => d.total));
  const weekTotal = dayData.reduce((sum, d) => sum + d.total, 0);
  const studyDayCount = dayData.filter((d) => d.dayLessons.length > 0).length;

  return (
    <div className="animate-rise">
      <header className="mb-7">
        <p className="eyebrow">The next seven days</p>
        <h1 className="font-display mt-2 text-4xl tracking-tight sm:text-5xl">Agenda</h1>
        <p className="mt-2 text-ink-soft">
          {weekTotal > 0
            ? `${formatMinutes(weekTotal)} planned across ${studyDayCount} study day${studyDayCount === 1 ? "" : "s"}.`
            : "Nothing scheduled in the next seven days."}
        </p>
      </header>

      {/* Week overview */}
      <section aria-label="Week overview" className="card mb-8 p-4 sm:p-6">
        <div className="grid grid-cols-7 gap-1.5 sm:gap-3">
          {dayData.map(({ date, total }, i) => {
            const hasWork = total > 0;
            const height = hasWork ? Math.max(16, Math.round((total / maxMinutes) * 100)) : 4;
            return (
              <div
                key={date}
                className={`flex flex-col items-center gap-2 rounded-xl px-1 py-2 text-center ${
                  i === 0 ? "bg-accent-soft" : ""
                }`}
              >
                <span className={`text-[10px] font-semibold uppercase tracking-wider ${i === 0 ? "text-accent" : "text-muted"}`}>
                  {WEEKDAY_SHORT[weekday(date)]}
                </span>
                <div className="flex h-16 w-full items-end justify-center" aria-hidden="true">
                  <div
                    className="w-3 rounded-full transition-[height] duration-500"
                    style={{
                      height: `${height}%`,
                      background: hasWork ? "var(--accent)" : "var(--line)",
                      opacity: hasWork ? (i === 0 ? 1 : 0.75) : 1,
                    }}
                  />
                </div>
                <span className={`text-[11px] font-medium ${hasWork ? "text-ink-soft" : "text-muted"}`}>
                  {hasWork ? formatMinutes(total) : "—"}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Day list */}
      <ol className="space-y-3">
        {dayData.map(({ date, dayLessons, total }, index) => {
          const h = dayHeading(date);
          const isToday = index === 0;
          return (
            <li key={date} className="animate-rise" style={{ animationDelay: `${index * 40}ms` }}>
              <article className="card p-5 sm:p-6">
                <div className="flex items-start gap-4">
                  <div
                    className={`flex w-14 shrink-0 flex-col items-center rounded-xl border py-2 ${
                      isToday ? "border-accent/30 bg-accent-soft" : "border-line bg-surface-2"
                    }`}
                  >
                    <span className={`text-[10px] font-semibold uppercase tracking-wider ${isToday ? "text-accent" : "text-muted"}`}>
                      {isToday ? "Today" : h.weekday}
                    </span>
                    <span className={`font-display text-2xl leading-none ${isToday ? "text-accent" : "text-ink"}`}>
                      {h.day}
                    </span>
                    <span className="mt-0.5 text-[10px] font-medium text-muted">{h.month}</span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="font-semibold tracking-tight">
                        {isToday ? "Today" : `${h.weekday}, ${h.day} ${h.month}`}
                      </h2>
                      {dayLessons.length > 0 ? (
                        <span className="badge badge-accent">{formatMinutes(total)}</span>
                      ) : (
                        <span className="badge badge-muted">Rest day</span>
                      )}
                    </div>

                    {dayLessons.length > 0 && (
                      <ul className="mt-3 divide-y divide-line">
                        {dayLessons.map((lesson) => {
                          const course = courseById.get(lesson.course_id);
                          if (!course) return null;
                          const minutes = effectiveMinutes(lesson.duration_seconds, course.playback_speed);
                          return (
                            <li key={lesson.id} className="flex items-center gap-3 py-2.5 text-sm first:pt-0 last:pb-0">
                              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
                              <div className="min-w-0 flex-1">
                                <p className="truncate font-medium">{lesson.title}</p>
                                <p className="mt-0.5 text-xs text-muted">{course.title}</p>
                              </div>
                              <span className="shrink-0 text-xs font-medium text-muted">{formatMinutes(minutes)}</span>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                </div>
              </article>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
