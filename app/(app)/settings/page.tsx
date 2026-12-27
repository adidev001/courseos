import { requireUser } from "@/lib/auth";
import { getCourses, getLessons, getStudyDays } from "@/lib/data";
import { formatMinutes, todayInTimeZone } from "@/lib/dates";
import { SignOutButton } from "@/components/SignOutButton";
import { TimeZoneForm } from "@/components/TimeZoneForm";
import { DeleteAccountButton } from "@/components/DeleteAccountButton";
import { ProfileNameForm } from "@/components/ProfileNameForm";
import { ExportButtons } from "@/components/ExportButtons";
import { StudyHeatmap } from "@/components/StudyHeatmap";
import { ReminderTimeForm } from "@/components/ReminderTimeForm";
import { computeStreaks } from "@/lib/stats";
import { effectiveMinutes, MAX_COURSES_PER_USER } from "@/lib/types";

export default async function SettingsPage() {
  const { supabase, user, timeZone, displayName } = await requireUser();
  const [courses, lessons, studyDays, profileRow] = await Promise.all([
    getCourses(supabase, user.id),
    getLessons(supabase, user.id),
    getStudyDays(supabase, user.id),
    supabase.from("profiles").select("reminder_time").eq("user_id", user.id).maybeSingle(),
  ]);
  const today = todayInTimeZone(timeZone);
  const streaks = computeStreaks(studyDays, today);
  const reminderTime = (profileRow.data?.reminder_time as string | null) ?? "";

  const completed = lessons.filter((l) => l.completed_at !== null).length;
  const inProgress = lessons.filter((l) => l.completed_at === null && l.last_position_seconds > 0).length;
  const courseById = new Map(courses.map((c) => [c.id, c]));
  const totalMinutes = lessons.reduce((sum, l) => {
    const c = courseById.get(l.course_id);
    return sum + (c ? effectiveMinutes(l.duration_seconds, c.playback_speed) : 0);
  }, 0);
  const completedMinutes = lessons
    .filter((l) => l.completed_at !== null)
    .reduce((sum, l) => {
      const c = courseById.get(l.course_id);
      return sum + (c ? effectiveMinutes(l.duration_seconds, c.playback_speed) : 0);
    }, 0);

  const finishedCourses = courses.filter((c) => {
    const cl = lessons.filter((l) => l.course_id === c.id);
    return cl.length > 0 && cl.every((l) => l.completed_at !== null);
  }).length;
  const percent = lessons.length > 0 ? Math.round((completed / lessons.length) * 100) : 0;
  const initial = displayName.slice(0, 1).toUpperCase();

  return (
    <div className="animate-rise">
      <header className="mb-7">
        <p className="eyebrow">Your info</p>
        <h1 className="font-display mt-2 text-4xl tracking-tight sm:text-5xl">Settings</h1>
      </header>

      {/* Profile hero card */}
      <section className="card card-elevated relative mb-6 overflow-hidden p-6 sm:p-8" aria-labelledby="profile-heading">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full opacity-70 blur-3xl"
          style={{ background: "radial-gradient(circle, rgba(200,69,31,0.28), transparent 70%)" }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-16 h-56 w-56 rounded-full opacity-60 blur-3xl"
          style={{ background: "radial-gradient(circle, rgba(246,196,128,0.35), transparent 70%)" }}
        />

        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center">
          <div
            className="flex h-20 w-20 shrink-0 items-center justify-center rounded-[24px] text-3xl font-bold text-white"
            style={{
              background: "linear-gradient(160deg, #e05b33 0%, #c8451f 55%, #9d3314 100%)",
              boxShadow:
                "inset 0 2px 0 rgba(255,255,255,0.4), inset 0 -3px 6px rgba(90,25,8,0.3), 0 14px 30px -12px rgba(200,69,31,0.6)",
            }}
            aria-hidden="true"
          >
            {initial}
          </div>

          <div className="min-w-0 flex-1">
            <p className="eyebrow mb-1">Profile</p>
            <ProfileNameForm initialName={displayName} email={user.email ?? ""} />
          </div>

          <div className="flex shrink-0 flex-col items-start gap-1 sm:items-end">
            <span className="badge badge-accent">
              {finishedCourses} of {courses.length} courses finished
            </span>
            <span className="text-xs text-muted">
              {courses.length} of {MAX_COURSES_PER_USER} slots used
            </span>
          </div>
        </div>

        {/* Progress */}
        <div className="relative mt-7">
          <div className="flex items-center justify-between text-xs font-medium text-muted">
            <span>Overall progress</span>
            <span>
              {completed} of {lessons.length} lessons · {percent}%
            </span>
          </div>
          <div className="progress mt-2">
            <span style={{ width: `${percent}%` }} />
          </div>
        </div>

        {/* Detailed stats */}
        <dl className="relative mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <ProfileStat label="Courses" value={String(courses.length)} hint={`${finishedCourses} finished`} />
          <ProfileStat label="Videos done" value={String(completed)} hint={`of ${lessons.length} lessons`} accent />
          <ProfileStat label="In progress" value={String(inProgress)} hint="started, not finished" />
          <ProfileStat
            label="Study time"
            value={formatMinutes(completedMinutes)}
            hint={`of ${formatMinutes(totalMinutes)} planned`}
          />
        </dl>
      </section>

      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <div className="space-y-6">
          <section className="card p-5 sm:p-6" aria-labelledby="tz-heading">
            <h2 id="tz-heading" className="font-semibold">
              Time zone
            </h2>
            <p className="muted mb-4 mt-1 text-sm">
              Used to decide what &ldquo;today&rdquo; is for your schedule.
            </p>
            <TimeZoneForm initialTimeZone={timeZone} />
          </section>

          <section className="card p-5 sm:p-6" aria-labelledby="reminder-heading">
            <h2 id="reminder-heading" className="font-semibold">
              Daily reminder time
            </h2>
            <p className="muted mb-4 mt-1 text-sm">
              When the browser reminder fires on days you have lessons planned.
            </p>
            <ReminderTimeForm initialTime={reminderTime} />
          </section>

          <section className="card p-5 sm:p-6" aria-labelledby="activity-heading">
            <div className="mb-3 flex items-baseline justify-between">
              <h2 id="activity-heading" className="font-semibold">
                Study activity
              </h2>
              <span className="text-xs text-muted">
                {streaks.current}-day streak · best {streaks.best}
              </span>
            </div>
            <StudyHeatmap studyDays={studyDays} today={today} />
          </section>
        </div>

        <div className="space-y-6">
          <section className="card p-5 sm:p-6" aria-labelledby="export-heading">
            <h2 id="export-heading" className="font-semibold">
              Export &amp; backup
            </h2>
            <p className="muted mb-4 mt-1 text-sm">
              Read-only downloads of your data and schedule.
            </p>
            <ExportButtons />
          </section>

          <section className="card p-5 sm:p-6" aria-labelledby="account-heading">
            <h2 id="account-heading" className="font-semibold">
              Account
            </h2>
            <p className="muted mb-4 mt-1 text-sm">Sign out of CourseOS on this device.</p>
            <SignOutButton />
          </section>

          <section className="card border-danger/25 p-5 sm:p-6" aria-labelledby="delete-heading">
            <h2 id="delete-heading" className="font-semibold text-danger">
              Delete account
            </h2>
            <p className="muted mb-4 mt-1 text-sm">
              Removes your account, courses, lessons, progress and study days immediately.
            </p>
            <DeleteAccountButton />
          </section>
        </div>
      </div>
    </div>
  );
}

function ProfileStat({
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
    <div className="rounded-2xl border border-line bg-surface-2 p-4">
      <dt className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">{label}</dt>
      <dd className={`font-display mt-1 text-2xl leading-none tracking-tight ${accent ? "text-accent" : ""}`}>
        {value}
      </dd>
      <dd className="mt-1.5 text-xs text-muted">{hint}</dd>
    </div>
  );
}
