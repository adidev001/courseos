"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function StudyAnywayButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onClick = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/study-anyway", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not move the next lesson.");
        return;
      }
      router.refresh();
    } catch {
      setError("Could not reach the server. Try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mt-4">
      <button type="button" onClick={onClick} disabled={loading} className="btn btn-secondary">
        {loading ? (
          <>
            <span className="spinner" aria-hidden="true" /> Moving…
          </>
        ) : (
          "Study anyway"
        )}
      </button>
      {error && (
        <p className="mt-2 text-xs text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
