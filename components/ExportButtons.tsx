"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ToastProvider";

/** Read-only download links for the JSON backup and the .ics calendar. */
export function ExportButtons() {
  const router = useRouter();
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const download = async (url: string, filename: string) => {
    setBusy(filename);
    setError(null);
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error("Download failed");
      const blob = await res.blob();
      const href = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = href;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(href);
    } catch {
      setError("Could not download. Try again.");
    } finally {
      setBusy(null);
    }
  };

  const restore = async (file: File) => {
    setBusy("restore");
    setError(null);
    try {
      const text = await file.text();
      JSON.parse(text); // validate JSON before sending
      const res = await fetch("/api/import-backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: text,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not restore this backup.");
        return;
      }
      toast(
        `Restored ${data.restoredCourses} course${data.restoredCourses === 1 ? "" : "s"} and ${data.restoredLessons} lessons.`,
        "success",
      );
      router.refresh();
    } catch {
      setError("That doesn't look like a valid CourseOS backup file.");
    } finally {
      setBusy(null);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => download("/api/export", "courseos-backup.json")}
          disabled={busy !== null}
        >
          {busy === "courseos-backup.json" ? (
            <>
              <span className="spinner" aria-hidden="true" /> Exporting…
            </>
          ) : (
            "Download backup (JSON)"
          )}
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => download("/api/export/calendar", "courseos-schedule.ics")}
          disabled={busy !== null}
        >
          {busy === "courseos-schedule.ics" ? (
            <>
              <span className="spinner" aria-hidden="true" /> Exporting…
            </>
          ) : (
            "Download calendar (.ics)"
          )}
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => fileRef.current?.click()}
          disabled={busy !== null}
        >
          {busy === "restore" ? (
            <>
              <span className="spinner" aria-hidden="true" /> Restoring…
            </>
          ) : (
            "Restore from backup"
          )}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void restore(file);
          }}
        />
      </div>
      <p className="muted mt-2 text-xs">
        Backup includes courses, lessons, progress and study days. The calendar contains your
        upcoming scheduled lessons. Restore only adds courses that aren&apos;t already in your account.
      </p>
      {error && (
        <p className="mt-2 text-sm text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
