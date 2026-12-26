"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function DeleteCourseButton({ courseId, title }: { courseId: string; title: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const remove = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/courses/${courseId}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        setError(data?.error ?? "Could not delete the course.");
        return;
      }
      router.push("/courses");
      router.refresh();
    } catch {
      setError("Could not reach the server. Try again.");
    } finally {
      setLoading(false);
    }
  };

  if (!confirming) {
    return (
      <button type="button" className="btn btn-danger" onClick={() => setConfirming(true)}>
        Delete course
      </button>
    );
  }

  return (
    <div className="card border-danger/30 p-5 text-sm">
      <p>
        Delete <span className="font-semibold">{title}</span> and all its lessons and progress?
        This can&apos;t be undone.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className="btn btn-danger" onClick={remove} disabled={loading}>
          {loading ? (
            <>
              <span className="spinner" aria-hidden="true" /> Deleting…
            </>
          ) : (
            "Yes, delete course"
          )}
        </button>
        <button type="button" className="btn btn-secondary" onClick={() => setConfirming(false)} disabled={loading}>
          Cancel
        </button>
      </div>
      {error && (
        <p className="mt-2 text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
