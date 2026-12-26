"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { scheduleLessons, type SchedulableLesson } from "@/lib/scheduler";
import { formatDayLabel, formatMinutes } from "@/lib/dates";

const WEEKDAYS = [
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
  { value: 6, label: "Sat" },
  { value: 0, label: "Sun" },
];

interface Preview {
  playlistId: string;
  title: string;
  lessonCount: number;
  skippedCount: number;
  lessons: SchedulableLesson[];
}

export function AddCourseForm({ today }: { today: string }) {
  const router = useRouter();
  const [playlist, setPlaylist] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [studyDays, setStudyDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [dailyMinutes, setDailyMinutes] = useState(30);
  const [speed, setSpeed] = useState(1);
  const [fetching, setFetching] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);

  const schedule = useMemo(() => {
    if (!preview) return null;
    return scheduleLessons(preview.lessons, {
      study_days: studyDays,
      daily_minutes: dailyMinutes,
      playback_speed: speed,
      startDate: today,
    });
  }, [preview, studyDays, dailyMinutes, speed, today]);

  const toggleDay = (day: number) => {
    setStudyDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort(),
    );
  };

  const fetchPreview = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    setError(null);
    if (!playlist.trim()) {
      setError("Paste a YouTube playlist link or ID first.");
      return;
    }
    setFetching(true);
    setPreview(null);
    try {
      const res = await fetch("/api/import/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ playlist }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not import this playlist.");
        return;
      }
      setPreview(data);
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setFetching(false);
    }
  };

  const confirmImport = async () => {
    if (!preview) return;
    setImporting(true);
    setError(null);
    try {
      const res = await fetch("/api/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          playlist: preview.playlistId,
          study_days: studyDays,
          daily_minutes: dailyMinutes,
          playback_speed: speed,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Import failed. Nothing was saved — try again.");
        return;
      }
      router.push(`/courses/${data.courseId}`);
      router.refresh();
    } catch {
      setError("Could not reach the server. Nothing was saved — try again.");
    } finally {
      setImporting(false);
    }
  };

  return (
    <section className="card card-elevated p-5 sm:p-6" aria-labelledby="add-course-title">
      <h2 id="add-course-title" className="text-base font-semibold tracking-tight">
        Add a course
      </h2>
      <p className="muted mt-1 text-sm">Paste a public YouTube playlist link or ID.</p>

      <form onSubmit={fetchPreview} className="mt-4">
        <label htmlFor="playlist-url" className="label">
          Playlist URL or ID
        </label>
        <input
          id="playlist-url"
          className="input"
          placeholder="https://www.youtube.com/playlist?list=…"
          value={playlist}
          onChange={(e) => {
            setPlaylist(e.target.value);
            if (error) setError(null);
          }}
          disabled={fetching || importing}
          aria-invalid={touched && !playlist.trim()}
          autoComplete="off"
          spellCheck={false}
        />
        <button
          type="submit"
          className="btn btn-primary mt-3 w-full"
          disabled={fetching || importing || !playlist.trim()}
        >
          {fetching ? (
            <>
              <span className="spinner" aria-hidden="true" /> Fetching playlist…
            </>
          ) : (
            "Preview schedule"
          )}
        </button>
      </form>

      {error && (
        <div
          role="alert"
          className="mt-3 rounded-xl border border-danger/25 bg-danger-soft px-3 py-2.5 text-sm text-danger"
        >
          {error}
        </div>
      )}

      {fetching && (
        <div className="mt-4 space-y-2" aria-hidden="true">
          <div className="skeleton h-5 w-2/3" />
          <div className="skeleton h-4 w-1/3" />
          <div className="skeleton h-10 w-full" />
        </div>
      )}

      {preview && (
        <div className="mt-5 space-y-5 border-t border-line pt-5">
          <div>
            <p className="text-sm font-semibold leading-snug">{preview.title}</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              <span className="badge badge-accent">{preview.lessonCount} lessons</span>
              {preview.skippedCount > 0 && (
                <span className="badge badge-muted">{preview.skippedCount} skipped</span>
              )}
            </div>
            {preview.skippedCount > 0 && (
              <p className="mt-2 text-xs leading-relaxed text-muted">
                {preview.skippedCount} unavailable video{preview.skippedCount === 1 ? " was" : "s were"} skipped
                (private, deleted, live, or not embeddable).
              </p>
            )}
          </div>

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
              <label className="label" htmlFor="daily-minutes">
                Daily minutes
              </label>
              <input
                id="daily-minutes"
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
              <label className="label" htmlFor="speed">
                Playback speed
              </label>
              <select
                id="speed"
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

          {schedule && studyDays.length > 0 && (
            <div className="rounded-xl border border-line bg-surface-2 p-4">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">
                  Estimated finish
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

          <div className="flex flex-col gap-2 sm:flex-row-reverse">
            <button
              type="button"
              className="btn btn-primary flex-1"
              onClick={confirmImport}
              disabled={importing || fetching || studyDays.length === 0}
            >
              {importing ? (
                <>
                  <span className="spinner" aria-hidden="true" /> Importing…
                </>
              ) : (
                "Import course"
              )}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setPreview(null);
                setError(null);
              }}
              disabled={importing}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
