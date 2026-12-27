"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

/** Move a course up or down in the list (persists sort_order). */
export function CourseReorderControls({
  courseId,
  order,
  index,
}: {
  courseId: string;
  order: string[];
  index: number;
}) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);

  const move = async (direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= order.length) return;
    const next = [...order];
    [next[index], next[target]] = [next[target], next[index]];
    setSaving(true);
    try {
      const res = await fetch("/api/courses/reorder", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order: next }),
      });
      if (res.ok) router.refresh();
    } finally {
      setSaving(false);
    }
  };

  return (
    <span className="inline-flex items-center gap-1">
      <button
        type="button"
        className="btn btn-ghost btn-sm px-2"
        onClick={() => move(-1)}
        disabled={saving || index === 0}
        aria-label="Move course up"
        title="Move up"
      >
        ↑
      </button>
      <button
        type="button"
        className="btn btn-ghost btn-sm px-2"
        onClick={() => move(1)}
        disabled={saving || index === order.length - 1}
        aria-label="Move course down"
        title="Move down"
      >
        ↓
      </button>
    </span>
  );
}
