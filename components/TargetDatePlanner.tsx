"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { planForTargetDate, type SchedulableLesson } from "@/lib/scheduler";
import { formatDayLabel, formatMinutes } from "@/lib/dates";
import { useToast } from "@/components/ToastProvider";

interface Props {
  lessons: SchedulableLesson[];
  studyDays: number[];
  playbackSpeed: number;
  today: string;
  courseId: string;
}

/** Deadline mode: pick a target date, see the daily minutes needed, apply it. */
export function TargetDatePlanner({ lessons, studyDays, playbackSpeed, today, courseId }: Props) {
  const router = useRouter();
  const { toast } = useToast();
  const [target, setTarget] = useState("");
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const minDate = useMemo(() => {
    const d = new Date(`${today}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + 1);
    return d.toISOString().slice(0, 10);
  }, [today]);

  const plan = useMemo(() => {
    if (!target || lessons.length === 0 || studyDays.length === 0) return null;
    return planForTargetDate(lessons, { study_days: studyDays, playback_speed: playbackSpeed, startDate: today }, target);
  }, [target, lessons, studyDays, playbackSpeed, today]);

  const apply = async () => {
    if (!plan || !plan.reachable) return;
    setApplying(true);
    setError(null);
    try {
      const res = await fetch(`/api/courses/${courseId}/settings`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ daily_minutes: plan.requiredDailyMinutes }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not apply the new daily minutes.");
        return;
      }
      toast(`Daily minutes set to ${formatMinutes(plan.requiredDailyMinutes)}. Schedule updated.`, "success");
      router.refresh();
    } catch {
      setError("Could not reach the server. Try again.");
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="card p-5 sm:p-6">
      <p className="text-sm font-semibold">Target finish date</p>
      <p className="muted mt-1 text-sm leading-relaxed">
        Pick a date you want to finish by. We&apos;ll tell you the daily minutes needed — nothing is
        changed until you save it in Study plan.
      </p>
      <div className="mt-4 flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="target-date" className="label">
            Finish by
          </label>
          <input
            id="target-date"
            type="date"
            className="input"
            min={minDate}
            value={target}
            onChange={(e) => setTarget(e.target.value)}
          />
        </div>
      </div>

      {plan && (
        <div
          className="mt-4 rounded-xl border p-4 text-sm"
          style={{
            borderColor: plan.reachable ? "var(--line)" : "rgba(154,98,16,0.3)",
            background: plan.reachable ? "var(--surface-2)" : "var(--warn-soft)",
          }}
        >
          {plan.reachable ? (
            <>
              <p>
                You need about{" "}
                <span className="font-semibold text-accent">
                  {formatMinutes(plan.requiredDailyMinutes)}/day
                </span>{" "}
                to finish by {formatDayLabel(target)}.
              </p>
              <p className="muted mt-1 text-xs">
                Projected finish at that pace: {plan.finishDate ? formatDayLabel(plan.finishDate) : "—"}.
              </p>
              <button
                type="button"
                className="btn btn-primary btn-sm mt-3"
                onClick={apply}
                disabled={applying}
              >
                {applying ? (
                  <>
                    <span className="spinner" aria-hidden="true" /> Applying…
                  </>
                ) : (
                  `Apply ${formatMinutes(plan.requiredDailyMinutes)}/day`
                )}
              </button>
            </>
          ) : (
            <>
              <p className="font-medium text-warn">That date is too soon.</p>
              <p className="muted mt-1 text-xs">
                Even at {formatMinutes(plan.requiredDailyMinutes)}/day the earliest finish is{" "}
                {plan.finishDate ? formatDayLabel(plan.finishDate) : "—"} on your current study days.
                Try adding more study days or picking a later date.
              </p>
            </>
          )}
        </div>
      )}
      {lessons.length === 0 && (
        <p className="muted mt-3 text-xs">All lessons are complete — nothing left to plan.</p>
      )}
      {error && (
        <p className="mt-2 text-sm text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
