"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ToastProvider";

export function TimeZoneForm({ initialTimeZone }: { initialTimeZone: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const [timeZone, setTimeZone] = useState(initialTimeZone);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Offer the browser's zone if the stored one is still the default.
    const browserZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (browserZone && initialTimeZone === "UTC" && browserZone !== "UTC") {
      setTimeZone(browserZone);
    }
  }, [initialTimeZone]);

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ time_zone: timeZone }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not save.");
        return;
      }
      toast("Time zone saved.", "success");
      router.refresh();
    } catch {
      setError("Could not reach the server. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <label htmlFor="time-zone" className="label">
        Time zone
      </label>
      <div className="flex flex-wrap gap-2">
        <input
          id="time-zone"
          className="input flex-1 basis-48"
          value={timeZone}
          onChange={(e) => setTimeZone(e.target.value)}
          placeholder="Asia/Kolkata"
          autoComplete="off"
          spellCheck={false}
        />
        <button type="button" className="btn btn-primary" onClick={save} disabled={saving || timeZone === initialTimeZone}>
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
