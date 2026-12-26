"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function DeleteAccountButton() {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const remove = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/account/delete", { method: "POST" });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        setError(data?.error ?? "Could not delete the account.");
        return;
      }
      router.push("/login");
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
        Delete my account
      </button>
    );
  }

  return (
    <div>
      <p className="text-sm">This permanently deletes your account, courses and progress. Continue?</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="btn btn-danger" onClick={remove} disabled={loading}>
          {loading ? (
            <>
              <span className="spinner" aria-hidden="true" /> Deleting…
            </>
          ) : (
            "Yes, delete everything"
          )}
        </button>
        <button type="button" className="btn btn-secondary" onClick={() => setConfirming(false)} disabled={loading}>
          Cancel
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
