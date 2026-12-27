"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ToastProvider";

/** HH:MM reminder time stored on profiles.reminder_time. */
export function ReminderTimeForm({ initialTime }: { initialTime: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const [time, setTime] = useState(initialTime || "18:00");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reminder_time: time }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not save.");
        return;
      }
      toast("Reminder time saved.", "success");
      router.refresh();
    } catch {
      setError("Could not reach the server. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <label htmlFor="reminder-time" className="label">
        Reminder time
      </label>
      <div className="flex flex-wrap gap-2">
        <input
          id="reminder-time"
          type="time"
          className="input w-auto"
          value={time}
          onChange={(e) => setTime(e.target.value)}
        />
        <button type="button" className="btn btn-primary" onClick={save} disabled={saving || time === (initialTime || "18:00")}>
          {saving ? (
            <>
              <span className="spinner" aria-hidden="true" /> Saving…
            </>
          ) : (
            "Save"
          )}
        </button>
      </div>
      {error && (
        <p className="mt-2 text-sm text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
