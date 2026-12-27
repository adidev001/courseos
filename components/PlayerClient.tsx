"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatDuration } from "@/lib/dates";
import { BookmarkButton } from "@/components/BookmarkButton";

function PlaylistSearch({
  playlist,
  currentLessonId,
}: {
  playlist: PlaylistItem[];
  currentLessonId: string;
}) {
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return playlist;
    return playlist.filter(
      (item) => item.title.toLowerCase().includes(q) || String(item.position) === q,
    );
  }, [playlist, query]);

  return (
    <>
      <div className="border-b border-line px-4 py-3">
        <label htmlFor="playlist-search" className="sr-only">
          Search lessons
        </label>
        <input
          id="playlist-search"
          type="search"
          className="input"
          placeholder="Search lessons…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoComplete="off"
        />
      </div>
      <ol className="max-h-[28rem] overflow-y-auto">
        {filtered.map((item) => {
          const current = item.id === currentLessonId;
          return (
            <li key={item.id}>
              <Link
                href={`/player/${item.id}`}
                aria-current={current ? "page" : undefined}
                className={`flex items-center gap-3 border-b border-line px-4 py-2.5 text-sm last:border-b-0 transition-colors ${
                  current ? "bg-accent-soft" : "hover:bg-surface-2"
                }`}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[11px] font-bold ${
                    item.completed
                      ? "bg-success-soft text-success"
                      : current
                        ? "bg-accent text-white"
                        : "bg-surface-2 text-muted"
                  }`}
                >
                  {item.completed ? "✓" : item.position}
                </span>
                <span
                  className={`min-w-0 flex-1 truncate ${
                    current ? "font-semibold text-accent" : item.completed ? "text-muted" : "text-ink-soft"
                  }`}
                >
                  {item.title}
                </span>
                <span className="shrink-0 text-[11px] text-muted">
                  {Math.round(item.duration_seconds / 60)}m
                </span>
              </Link>
            </li>
          );
        })}
        {filtered.length === 0 && (
          <li className="muted px-4 py-3 text-sm">No lessons match “{query}”.</li>
        )}
      </ol>
    </>
  );
}

// Minimal typings for the YouTube IFrame Player API.
interface YTPlayer {
  playVideo: () => void;
  pauseVideo: () => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlaybackRate: () => number;
  getAvailablePlaybackRates: () => number[];
  setPlaybackRate: (rate: number) => void;
  getPlayerState: () => number;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  destroy: () => void;
}
interface YTNamespace {
  Player: new (
    element: HTMLElement | string,
    options: {
      videoId: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: () => void;
        onStateChange?: (event: { data: number }) => void;
      };
    },
  ) => YTPlayer;
  PlayerState: { PLAYING: number; PAUSED: number; ENDED: number };
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

function loadYouTubeApi(): Promise<YTNamespace> {
  return new Promise((resolve) => {
    if (window.YT?.Player) {
      resolve(window.YT);
      return;
    }
    const existing = document.getElementById("youtube-iframe-api");
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previous?.();
      resolve(window.YT!);
    };
    if (!existing) {
      const script = document.createElement("script");
      script.id = "youtube-iframe-api";
      script.src = "https://www.youtube.com/iframe_api";
      document.head.appendChild(script);
    }
  });
}

interface LessonProp {
  id: string;
  youtube_video_id: string;
  title: string;
  position: number;
  last_position_seconds: number;
  completed_at: string | null;
  made_for_kids: boolean;
  scheduled_date: string | null;
  duration_seconds: number;
  bookmarked?: boolean;
}

interface PlaylistItem {
  id: string;
  position: number;
  title: string;
  duration_seconds: number;
  completed: boolean;
  last_position_seconds: number;
}

interface Props {
  lesson: LessonProp;
  course: { id: string; title: string; playback_speed: number };
  nextLessonId: string | null;
  playlist: PlaylistItem[];
  completedCount: number;
  today: string;
}

export function PlayerClient({ lesson, course, nextLessonId, playlist, completedCount }: Props) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const studyDayRecorded = useRef(false);
  const lastSavedRef = useRef(lesson.last_position_seconds);
  const completedRef = useRef(lesson.completed_at !== null);

  const [ready, setReady] = useState(false);
  const [completed, setCompleted] = useState(lesson.completed_at !== null);
  const [appliedSpeed, setAppliedSpeed] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [elapsed, setElapsed] = useState(lesson.last_position_seconds);

  const send = useCallback(
    async (payload: Record<string, unknown>) => {
      try {
        await fetch(`/api/lessons/${lesson.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          keepalive: true,
        });
      } catch {
        // best-effort save
      }
    },
    [lesson.id],
  );

  const savePosition = useCallback(() => {
    const player = playerRef.current;
    if (!player) return;
    const position = Math.round(player.getCurrentTime());
    if (position === lastSavedRef.current) return;
    lastSavedRef.current = position;
    void send({ action: "progress", position });
  }, [send]);

  const markComplete = useCallback(async () => {
    if (completedRef.current) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/lessons/${lesson.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "complete" }),
      });
      if (!res.ok) throw new Error("Could not save");
      completedRef.current = true;
      setCompleted(true);
      router.refresh();
    } catch {
      setError("Could not mark the lesson complete. Try again.");
    } finally {
      setSaving(false);
    }
  }, [lesson.id, router]);

  const undo = useCallback(async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/lessons/${lesson.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "undo" }),
      });
      if (!res.ok) throw new Error("Could not save");
      completedRef.current = false;
      setCompleted(false);
      router.refresh();
    } catch {
      setError("Could not undo. Try again.");
    } finally {
      setSaving(false);
    }
  }, [lesson.id, router]);

  // Create the YouTube player.
  useEffect(() => {
    let cancelled = false;
    let player: YTPlayer | null = null;

    loadYouTubeApi().then((YT) => {
      if (cancelled || !containerRef.current) return;
      // YT.Player replaces its target element with an iframe, so give it a
      // fresh child each mount (React StrictMode mounts effects twice in dev).
      const mount = document.createElement("div");
      containerRef.current.replaceChildren(mount);
      player = new YT.Player(mount, {
        videoId: lesson.youtube_video_id,
        playerVars: {
          autoplay: 0,
          controls: 1,
          rel: 0,
          modestbranding: 1,
          playsinline: 1,
        },
        events: {
          onReady: () => {
            if (cancelled) return;
            playerRef.current = player;
            setReady(true);
            // Apply course speed, or the nearest speed the video offers.
            const available = player!.getAvailablePlaybackRates();
            if (available.length > 0) {
              const nearest = available.reduce((best, rate) =>
                Math.abs(rate - course.playback_speed) < Math.abs(best - course.playback_speed) ? rate : best,
              );
              player!.setPlaybackRate(nearest);
              setAppliedSpeed(nearest);
            }
            if (lesson.last_position_seconds > 0) {
              // Seek after a short delay so the iframe has buffered.
              setTimeout(() => {
                if (!cancelled && player) {
                  try {
                    player.seekTo(lesson.last_position_seconds, true);
                  } catch {
                    // ignore
                  }
                }
              }, 400);
            }
          },
          onStateChange: (event) => {
            const state = event.data;
            if (state === YT.PlayerState.PLAYING && !studyDayRecorded.current) {
              studyDayRecorded.current = true;
              void send({ action: "study_day" });
            }
            if (state === YT.PlayerState.PAUSED) {
              savePosition();
            }
            if (state === YT.PlayerState.ENDED) {
              lastSavedRef.current = 0;
              void markComplete();
            }
          },
        },
      });
    });

    return () => {
      cancelled = true;
      savePosition();
      try {
        player?.destroy();
      } catch {
        // ignore
      }
      playerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson.id]);

  // Save every 30 seconds while playing, and update the elapsed readout.
  useEffect(() => {
    const interval = setInterval(() => {
      const player = playerRef.current;
      if (!player) return;
      const YT = window.YT;
      if (YT && player.getPlayerState() === YT.PlayerState.PLAYING) {
        savePosition();
        setElapsed(Math.round(player.getCurrentTime()));
      }
    }, 30_000);
    return () => clearInterval(interval);
  }, [savePosition]);

  // Tick the elapsed readout every second (cheap, local only).
  useEffect(() => {
    const tick = setInterval(() => {
      const player = playerRef.current;
      const YT = window.YT;
      if (player && YT && player.getPlayerState() === YT.PlayerState.PLAYING) {
        try {
          setElapsed(Math.round(player.getCurrentTime()));
        } catch {
          // ignore
        }
      }
    }, 1000);
    return () => clearInterval(tick);
  }, []);

  // Save on leaving the page / tab.
  useEffect(() => {
    const onBeforeUnload = () => savePosition();
    const onVisibility = () => {
      if (document.visibilityState === "hidden") savePosition();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [savePosition]);

  // Keyboard shortcuts: C complete, U undo, N next lesson, [ / ] speed.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;

      if (e.key === "c" || e.key === "C") {
        if (!completedRef.current) {
          e.preventDefault();
          void markComplete();
        }
      } else if (e.key === "u" || e.key === "U") {
        if (completedRef.current) {
          e.preventDefault();
          void undo();
        }
      } else if (e.key === "n" || e.key === "N") {
        if (nextLessonId) {
          e.preventDefault();
          router.push(`/player/${nextLessonId}`);
        }
      } else if (e.key === "]" || e.key === "[") {
        const player = playerRef.current;
        if (!player) return;
        const rates = player.getAvailablePlaybackRates();
        if (rates.length === 0) return;
        const current = player.getPlaybackRate();
        const idx = rates.findIndex((r) => Math.abs(r - current) < 0.01);
        const nextIdx = Math.max(0, Math.min(rates.length - 1, idx + (e.key === "]" ? 1 : -1)));
        if (nextIdx !== idx) {
          e.preventDefault();
          player.setPlaybackRate(rates[nextIdx]);
          setAppliedSpeed(rates[nextIdx]);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [markComplete, undo, nextLessonId, router]);

  const coursePercent =
    playlist.length > 0 ? Math.round((completedCount / playlist.length) * 100) : 0;
  const totalDuration = lesson.duration_seconds;
  const progressPct = totalDuration > 0 ? Math.min(100, Math.round((elapsed / totalDuration) * 100)) : 0;

  return (
    <div className="animate-rise">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href={`/courses/${course.id}`} className="link text-sm">
            ← {course.title}
          </Link>
          <h1 className="font-display mt-2 text-2xl leading-snug tracking-tight sm:text-3xl">
            {lesson.position}. {lesson.title}
          </h1>
          <div className="mt-1">
            <BookmarkButton lessonId={lesson.id} initial={!!lesson.bookmarked} />
          </div>
        </div>
        <div className="min-w-[140px] text-right">
          <p className="text-xs text-muted">
            {completedCount} of {playlist.length} lessons complete
          </p>
          <div className="progress mt-1.5">
            <span style={{ width: `${coursePercent}%` }} />
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_300px] lg:items-start">
        <div>
          <div className="card overflow-hidden p-0" style={{ aspectRatio: "16 / 9", background: "#000" }}>
            <div ref={containerRef} className="h-full w-full [&>iframe]:h-full [&>iframe]:w-full" />
          </div>

          {!ready && (
            <div className="mt-3 flex items-center gap-2 text-sm text-muted">
              <span className="spinner" aria-hidden="true" /> Loading player…
            </div>
          )}

          <div className="card mt-4 p-4 sm:p-5">
            <div className="flex items-center justify-between text-xs font-medium text-muted">
              <span>
                {formatDuration(elapsed)} / {formatDuration(totalDuration)}
              </span>
              <span>{progressPct}% watched</span>
            </div>
            <div className="progress mt-2">
              <span style={{ width: `${progressPct}%` }} />
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              {!completed ? (
                <button type="button" className="btn btn-primary" onClick={markComplete} disabled={saving}>
                  {saving ? (
                    <>
                      <span className="spinner" aria-hidden="true" /> Saving…
                    </>
                  ) : (
                    "Mark complete"
                  )}
                </button>
              ) : (
                <button type="button" className="btn btn-secondary" onClick={undo} disabled={saving}>
                  {saving ? "Saving…" : "Undo complete"}
                </button>
              )}
              {completed && nextLessonId && (
                <button type="button" className="btn btn-primary" onClick={() => router.push(`/player/${nextLessonId}`)}>
                  Next lesson →
                </button>
              )}
            </div>

            {completed && (
              <p className="mt-3 flex items-center gap-2 text-sm font-medium text-success">
                <span aria-hidden="true">✓</span> Lesson complete.
              </p>
            )}
            {appliedSpeed !== null && Math.abs(appliedSpeed - course.playback_speed) > 0.001 && (
              <p className="mt-2 text-xs text-muted">
                This video doesn&apos;t offer {course.playback_speed}x; playing at {appliedSpeed}x.
              </p>
            )}
            {error && (
              <p className="mt-2 text-sm text-danger" role="alert">
                {error}
              </p>
            )}
            <p className="mt-4 text-xs text-muted">
              Shortcuts: <kbd>C</kbd> complete · <kbd>U</kbd> undo · <kbd>N</kbd> next · <kbd>[</kbd>{" "}
              <kbd>]</kbd> speed. Video provided by YouTube.
            </p>
          </div>
        </div>

        {/* Playlist navigation */}
        <aside className="card overflow-hidden lg:sticky lg:top-8">
          <div className="border-b border-line px-4 py-3">
            <p className="text-sm font-semibold">Up next</p>
            <p className="text-xs text-muted">{course.title}</p>
          </div>
          <PlaylistSearch playlist={playlist} currentLessonId={lesson.id} />
        </aside>
      </div>
    </div>
  );
}
