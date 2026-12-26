"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { formatDayLabel } from "@/lib/dates";
import { useToast } from "@/components/ToastProvider";

interface Preview {
  oldFinishDate: string | null;
  newFinishDate: string | null;
  movedCount: number;
}

interface Props {
  courseId: string;
  today: string;
  overdueCount: number;
  finishDate: string | null;
}

export function ShiftSchedulePanel({ courseId, today, overdueCount, finishDate }: Props) {
  const router = useRouter();
  const { toast } = useToast();
  const [preview, setPreview] = useState<Preview | null>(null);
  const [loading, setLoading] = useState(false);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const loadPreview = async () => {
    setLoading(true);
    setError(null);
    setDone(false);
    try {
      const res = await fetch(`/api/courses/${courseId}/shift?today=${encodeURIComponent(today)}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not preview the shift.");
        return;
      }
      setPreview(data);
    } catch {
      setError("Could not reach the server. Try again.");
    } finally {
      setLoading(false);
    }
  };

  const apply = async () => {
    setApplying(true);
    setError(null);
    try {
      const res = await fetch(`/api/courses/${courseId}/shift`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ today }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not apply the shift.");
        return;
      }
      setPreview(null);
      setDone(true);
      toast("Schedule shifted. You're back on track.", "success");
      router.refresh();
    } catch {
      setError("Could not reach the server. Try again.");
    } finally {
      setApplying(false);
    }
  };

  useEffect(() => {
    setPreview(null);
    setDone(false);
  }, [courseId]);

  return (
    <div className="card p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold">
            {overdueCount > 0
              ? `${overdueCount} lesson${overdueCount === 1 ? " is" : "s are"} behind`
              : "Your schedule is on track"}
          </p>
          <p className="muted mt-1 text-sm leading-relaxed">
            Recalculate this course&apos;s unfinished lessons from today. Completed lessons never move.
          </p>
        </div>
        {overdueCount > 0 && <span className="badge badge-warn shrink-0">{overdueCount} overdue</span>}
      </div>

      {finishDate && !preview && !done && (
        <p className="muted mt-3 text-xs">Current finish: {finishDate}</p>
      )}

      {!preview && !done && (
        <button type="button" className="btn btn-primary mt-4" onClick={loadPreview} disabled={loading}>
          {loading ? (
            <>
              <span className="spinner" aria-hidden="true" /> Calculating…
            </>
          ) : (
            "Preview new schedule"
          )}
        </button>
      )}

      {preview && (
        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-line bg-surface-2 p-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">
                Previous finish
              </p>
              <p className="mt-1.5 text-lg font-semibold text-ink-soft line-through decoration-ink/30">
                {preview.oldFinishDate ? formatDayLabel(preview.oldFinishDate) : "—"}
              </p>
            </div>
            <div className="rounded-xl border border-accent/25 bg-accent-soft p-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-accent">
                New finish
              </p>
              <p className="mt-1.5 text-lg font-semibold text-accent">
                {preview.newFinishDate ? formatDayLabel(preview.newFinishDate) : "—"}
              </p>
            </div>
          </div>

          <p className="text-sm text-ink-soft">
            {preview.movedCount === 0
              ? "Everything is already on the earliest possible dates — nothing to move."
              : `${preview.movedCount} unfinished lesson${preview.movedCount === 1 ? "" : "s"} will move. Your completed lessons stay exactly where they are.`}
          </p>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn btn-primary"
              onClick={apply}
              disabled={applying || preview.movedCount === 0}
            >
              {applying ? (
                <>
                  <span className="spinner" aria-hidden="true" /> Applying…
                </>
              ) : (
                "Confirm shift"
              )}
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => setPreview(null)} disabled={applying}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {done && (
        <div className="mt-4 rounded-xl border border-success/25 bg-success-soft px-4 py-3 text-sm text-success">
          Schedule shifted. Your next lessons now start from today.
        </div>
      )}
      {error && (
        <p className="mt-3 text-sm text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
