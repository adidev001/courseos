"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { formatDayLabel, formatMinutes } from "@/lib/dates";
import { effectiveMinutes } from "@/lib/types";
import { LessonSearch } from "@/components/LessonSearch";
import { BookmarkButton } from "@/components/BookmarkButton";

export interface LessonRow {
  id: string;
  position: number;
  title: string;
  duration_seconds: number;
  scheduled_date: string | null;
  completed_at: string | null;
  bookmarked?: boolean;
}

export function CourseLessonsList({
  lessons,
  playbackSpeed,
  today,
}: {
  lessons: LessonRow[];
  playbackSpeed: number;
  today: string;
}) {
  const [query, setQuery] = useState("");
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return lessons.filter((l) => {
      if (onlyBookmarked && !l.bookmarked) return false;
      if (!q) return true;
      return l.title.toLowerCase().includes(q) || String(l.position) === q;
    });
  }, [lessons, query, onlyBookmarked]);
  const bookmarkCount = lessons.filter((l) => l.bookmarked).length;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="w-full max-w-sm flex-1">
          <LessonSearch onQueryChange={setQuery} count={filtered.length} total={lessons.length} />
        </div>
        {bookmarkCount > 0 && (
          <button
            type="button"
            onClick={() => setOnlyBookmarked((v) => !v)}
            aria-pressed={onlyBookmarked}
            className={`btn btn-sm ${onlyBookmarked ? "btn-primary" : "btn-secondary"}`}
          >
            ★ Bookmarked ({bookmarkCount})
          </button>
        )}
      </div>
      {filtered.length === 0 ? (
        <p className="muted text-sm">
          {onlyBookmarked && !query ? "No bookmarked lessons yet." : `No lessons match “${query}”.`}
        </p>
      ) : (
        <ol className="card divide-y divide-line overflow-hidden">
          {filtered.map((lesson) => {
            const isDone = lesson.completed_at !== null;
            const minutes = effectiveMinutes(lesson.duration_seconds, playbackSpeed);
            const isOverdue = !isDone && lesson.scheduled_date !== null && lesson.scheduled_date < today;
            const isToday = !isDone && lesson.scheduled_date === today;
            return (
              <li key={lesson.id} className="flex items-center gap-4 px-4 py-3 sm:px-5">
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                    isDone
                      ? "bg-success-soft text-success"
                      : isOverdue
                        ? "bg-warn-soft text-warn"
                        : "bg-surface-2 text-ink-soft"
                  }`}
                  aria-label={isDone ? "Completed" : `Lesson ${lesson.position}`}
                >
                  {isDone ? "✓" : lesson.position}
                </span>
                <div className="min-w-0 flex-1">
                  <p className={`truncate text-sm font-medium ${isDone ? "text-muted line-through" : ""}`}>
                    {lesson.title}
                  </p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted">
                    <span>
                      {lesson.scheduled_date ? formatDayLabel(lesson.scheduled_date) : "Unscheduled"}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{formatMinutes(minutes)}</span>
                    {isToday && <span className="badge badge-accent">Today</span>}
                    {isOverdue && <span className="badge badge-warn">Overdue</span>}
                  </p>
                </div>
                <BookmarkButton lessonId={lesson.id} initial={!!lesson.bookmarked} />
                {isDone ? (
                  <span className="badge badge-success shrink-0">Done</span>
                ) : (
                  <Link href={`/player/${lesson.id}`} className="btn btn-secondary btn-sm shrink-0">
                    Study
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
