"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { scheduleLessons, type SchedulableLesson } from "@/lib/scheduler";
import { formatDayLabel, formatMinutes } from "@/lib/dates";
import { useToast } from "@/components/ToastProvider";

const WEEKDAYS = [
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
  { value: 6, label: "Sat" },
  { value: 0, label: "Sun" },
];

interface Props {
  courseId: string;
  today: string;
  initialStudyDays: number[];
  initialDailyMinutes: number;
  initialSpeed: number;
  unfinishedLessons: SchedulableLesson[];
}

export function CourseSettingsForm({
  courseId,
  today,
  initialStudyDays,
  initialDailyMinutes,
  initialSpeed,
  unfinishedLessons,
}: Props) {
  const router = useRouter();
  const { toast } = useToast();
  const [studyDays, setStudyDays] = useState<number[]>(initialStudyDays);
  const [dailyMinutes, setDailyMinutes] = useState(initialDailyMinutes);
  const [speed, setSpeed] = useState(initialSpeed);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const schedule = useMemo(
    () =>
      scheduleLessons(unfinishedLessons, {
        study_days: studyDays,
        daily_minutes: dailyMinutes,
        playback_speed: speed,
        startDate: today,
      }),
    [unfinishedLessons, studyDays, dailyMinutes, speed, today],
  );

  const dirty =
    JSON.stringify([...studyDays].sort()) !== JSON.stringify([...initialStudyDays].sort()) ||
    dailyMinutes !== initialDailyMinutes ||
    speed !== initialSpeed;

  const toggleDay = (day: number) => {
    setStudyDays((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort()));
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/courses/${courseId}/settings`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ study_days: studyDays, daily_minutes: dailyMinutes, playback_speed: speed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not save settings.");
        return;
      }
      toast("Settings saved — unfinished lessons rescheduled.", "success");
      router.refresh();
    } catch {
      setError("Could not reach the server. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="card space-y-5 p-5 sm:p-6">
      <fieldset>
        <legend className="label">Study days</legend>
        <div className="flex flex-wrap gap-1.5">
          {WEEKDAYS.map((d) => {
            const active = studyDays.includes(d.value);
            return (
              <button
                key={d.value}
                type="button"
                onClick={() => toggleDay(d.value)}
                aria-pressed={active}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? "border-accent bg-accent text-white"
                    : "border-line-strong bg-surface text-ink-soft hover:border-ink/30"
                }`}
              >
                {d.label}
              </button>
            );
          })}
        </div>
        {studyDays.length === 0 && (
          <p className="mt-2 text-xs text-danger">Pick at least one study day.</p>
        )}
      </fieldset>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="edit-daily-minutes">
            Daily minutes
          </label>
          <input
            id="edit-daily-minutes"
            type="number"
            min={1}
            max={1440}
            inputMode="numeric"
            className="input"
            value={dailyMinutes}
            onChange={(e) => setDailyMinutes(Math.max(1, Math.min(1440, Number(e.target.value) || 1)))}
          />
        </div>
        <div>
          <label className="label" htmlFor="edit-speed">
            Playback speed
          </label>
          <select
            id="edit-speed"
            className="select"
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value))}
          >
            {[0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].map((s) => (
              <option key={s} value={s}>
                {s}x
              </option>
            ))}
          </select>
        </div>
      </div>

      {studyDays.length > 0 && (
        <div className="rounded-xl border border-line bg-surface-2 p-4">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">
              Projected finish
            </span>
            <span className="font-display text-xl text-accent">
              {schedule.finishDate ? formatDayLabel(schedule.finishDate) : "—"}
            </span>
          </div>
          <div className="mt-3 grid grid-cols-4 gap-2 text-center text-[11px] sm:grid-cols-7">
            {WEEKDAYS.map((d) => (
              <div
                key={d.value}
                className={`rounded-lg px-1 py-1.5 ${
                  studyDays.includes(d.value) ? "bg-surface text-ink-soft" : "text-muted/70"
                }`}
              >
                <p className="font-semibold">{d.label}</p>
                <p className="mt-0.5">
                  {studyDays.includes(d.value)
                    ? formatMinutes(schedule.minutesByWeekday[d.value] ?? 0)
                    : "—"}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {error && (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      )}

      <div className="flex items-center gap-3">
        <button
          type="button"
          className="btn btn-primary"
          onClick={save}
          disabled={saving || !dirty || studyDays.length === 0}
        >
          {saving ? (
            <>
              <span className="spinner" aria-hidden="true" /> Saving…
            </>
          ) : (
            "Save settings"
          )}
        </button>
        {dirty && !saving && <span className="text-xs text-muted">Unfinished lessons will be rescheduled.</span>}
      </div>
    </div>
  );
}
