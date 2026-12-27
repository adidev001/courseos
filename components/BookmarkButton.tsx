"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

/** Toggle the bookmark flag for a lesson. */
export function BookmarkButton({ lessonId, initial }: { lessonId: string; initial: boolean }) {
  const router = useRouter();
  const [bookmarked, setBookmarked] = useState(initial);
  const [saving, setSaving] = useState(false);

  const toggle = async () => {
    const next = !bookmarked;
    setBookmarked(next);
    setSaving(true);
    try {
      const res = await fetch(`/api/lessons/${lessonId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "bookmark", bookmarked: next }),
      });
      if (!res.ok) throw new Error("save");
      router.refresh();
    } catch {
      setBookmarked(!next);
    } finally {
      setSaving(false);
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={saving}
      aria-pressed={bookmarked}
      aria-label={bookmarked ? "Remove bookmark" : "Bookmark lesson"}
      title={bookmarked ? "Remove bookmark" : "Bookmark lesson"}
      className={`btn btn-ghost btn-sm shrink-0 px-2 ${bookmarked ? "text-accent" : ""}`}
    >
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill={bookmarked ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
        <path d="M6.5 3.5h11a1 1 0 0 1 1 1v16l-6.5-4-6.5 4v-16a1 1 0 0 1 1-1Z" />
      </svg>
    </button>
  );
}
