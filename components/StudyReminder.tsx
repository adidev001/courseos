"use client";

import { useEffect, useState } from "react";

/**
 * Opt-in browser notification reminding the user about today's planned study
 * time. Client-only (works while the tab is open); no server or push service.
 */
export function StudyReminder({
  minutesToday,
  lessonCount,
  reminderTime = "18:00",
}: {
  minutesToday: number;
  lessonCount: number;
  reminderTime?: string;
}) {
  const [supported, setSupported] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>("default");
  const [scheduled, setScheduled] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    setSupported(true);
    setPermission(Notification.permission);
    setScheduled(localStorage.getItem("courseos-reminder") === "1");
  }, []);

  useEffect(() => {
    if (!scheduled || permission !== "granted" || lessonCount === 0) return;
    const now = new Date();
    const key = `courseos-reminder-shown-${now.toDateString()}`;
    if (localStorage.getItem(key)) return;

    const [hh, mm] = reminderTime.split(":").map(Number);
    const target = new Date();
    target.setHours(Number.isFinite(hh) ? hh : 18, Number.isFinite(mm) ? mm : 0, 0, 0);
    const delay = target.getTime() - now.getTime();
    const timer = window.setTimeout(() => {
      if (localStorage.getItem(key)) return;
      try {
        new Notification("CourseOS — study time", {
          body: `${lessonCount} lesson${lessonCount === 1 ? "" : "s"} · ${minutesToday} min planned today.`,
        });
        localStorage.setItem(key, "1");
      } catch {
        // ignore
      }
    }, Math.max(1000, delay));
    return () => window.clearTimeout(timer);
  }, [scheduled, permission, lessonCount, minutesToday, reminderTime]);

  if (!supported) return null;

  const enable = async () => {
    const result = await Notification.requestPermission();
    setPermission(result);
    if (result === "granted") {
      localStorage.setItem("courseos-reminder", "1");
      setScheduled(true);
    }
  };

  const disable = () => {
    localStorage.removeItem("courseos-reminder");
    setScheduled(false);
  };

  if (lessonCount === 0) return null;

  return (
    <div className="card p-5 sm:p-6">
      <p className="text-sm font-semibold">Daily reminder</p>
      <p className="muted mt-1 text-sm leading-relaxed">
        Get a browser notification at 6pm on days you have lessons planned. Works while a CourseOS tab
        is open — no account or push service needed.
      </p>
      <div className="mt-3">
        {permission === "denied" ? (
          <p className="text-xs text-muted">Notifications are blocked in your browser settings.</p>
        ) : scheduled && permission === "granted" ? (
          <div className="flex items-center gap-3">
            <span className="badge badge-success">On</span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={disable}>
              Turn off
            </button>
          </div>
        ) : (
          <button type="button" className="btn btn-secondary btn-sm" onClick={enable}>
            Enable reminder
          </button>
        )}
      </div>
    </div>
  );
}
