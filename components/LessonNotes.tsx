"use client";

import { useEffect, useRef, useState } from "react";
import { useToast } from "@/components/ToastProvider";

/** Notes for one lesson, autosaved (debounced) to /api/lessons/[id]/notes. */
export function LessonNotes({ lessonId, initialBody }: { lessonId: string; initialBody: string }) {
  const { toast } = useToast();
  const [body, setBody] = useState(initialBody);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);
  const lastSavedRef = useRef(initialBody);

  const save = async (value: string) => {
    if (value === lastSavedRef.current) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/lessons/${lessonId}/notes`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: value }),
      });
      if (!res.ok) throw new Error("save");
      lastSavedRef.current = value;
    } catch {
      setError("Could not save your note.");
    } finally {
      setSaving(false);
    }
  };

  // Debounced autosave.
  useEffect(() => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      void save(body);
    }, 900);
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [body]);

  // Flush on unmount / tab close.
  useEffect(() => {
    const flush = () => {
      if (body !== lastSavedRef.current) {
        void fetch(`/api/lessons/${lessonId}/notes`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ body }),
          keepalive: true,
        });
      }
    };
    window.addEventListener("beforeunload", flush);
    return () => {
      window.removeEventListener("beforeunload", flush);
      flush();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [body]);

  return (
    <div className="card mt-4 p-4 sm:p-5">
      <div className="mb-2 flex items-center justify-between">
        <label htmlFor="lesson-notes" className="text-sm font-semibold">
          Notes
        </label>
        <span className="text-[11px] text-muted">
          {saving ? "Saving…" : error ? "" : body === lastSavedRef.current ? "Saved" : "Unsaved"}
        </span>
      </div>
      <textarea
        id="lesson-notes"
        className="input min-h-[96px] resize-y"
        placeholder="Jot down takeaways, questions, timestamps…"
        value={body}
        onChange={(e) => setBody(e.target.value)}
        maxLength={20000}
      />
      {error && (
        <p className="mt-2 text-sm text-danger" role="alert">
          {error}
        </p>
      )}
      <div className="mt-2 flex justify-end">
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => {
            void save(body).then(() => toast("Note saved.", "success"));
          }}
          disabled={saving || body === lastSavedRef.current}
        >
          Save note
        </button>
      </div>
    </div>
  );
}
