"use client";

import { useState } from "react";

/** Client-side lesson filter for the course lesson list and player sidebar. */
export function LessonSearch({
  placeholder = "Search lessons…",
  onQueryChange,
  count,
  total,
}: {
  placeholder?: string;
  onQueryChange: (q: string) => void;
  count: number;
  total: number;
}) {
  const [q, setQ] = useState("");
  return (
    <div className="relative">
      <label htmlFor="lesson-search" className="sr-only">
        Search lessons
      </label>
      <svg
        viewBox="0 0 24 24"
        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <circle cx="11" cy="11" r="6.5" />
        <path d="m16 16 4 4" />
      </svg>
      <input
        id="lesson-search"
        type="search"
        className="input pl-9"
        placeholder={placeholder}
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          onQueryChange(e.target.value);
        }}
        autoComplete="off"
      />
      {q && (
        <span className="muted absolute right-3 top-1/2 -translate-y-1/2 text-[11px]">
          {count}/{total}
        </span>
      )}
    </div>
  );
}
