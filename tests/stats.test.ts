import { describe, expect, it } from "vitest";
import { computeStreaks, buildHeatmap, weeklyStats, computeStats } from "@/lib/stats";
import { planForTargetDate } from "@/lib/scheduler";
import { buildBackup, buildCalendarEvents, eventsToIcs } from "@/lib/export";
import type { Course, Lesson } from "@/lib/types";

const course = (id: string, over: Partial<Course> = {}): Course => ({
  id,
  user_id: "u1",
  youtube_playlist_id: "PL" + id,
  title: "Course " + id,
  study_days: [1, 2, 3, 4, 5],
  daily_minutes: 30,
  playback_speed: 1,
  created_at: "2026-12-01T00:00:00Z",
  api_refreshed_at: "2026-12-01T00:00:00Z",
  ...over,
});

const lesson = (id: string, over: Partial<Lesson> = {}): Lesson => ({
  id,
  course_id: "c1",
  user_id: "u1",
  youtube_video_id: "v" + id,
  title: "Lesson " + id,
  position: 1,
  duration_seconds: 600,
  made_for_kids: false,
  api_refreshed_at: "2026-12-01T00:00:00Z",
  scheduled_date: null,
  last_position_seconds: 0,
  completed_at: null,
  ...over,
});

describe("computeStreaks", () => {
  it("counts a current streak ending today", () => {
    expect(computeStreaks(["2026-12-25", "2026-12-26", "2026-12-27"], "2026-12-27")).toEqual({
      current: 3,
      best: 3,
      totalDays: 3,
    });
  });

  it("keeps the streak alive if today is not studied yet but yesterday was", () => {
    expect(computeStreaks(["2026-12-25", "2026-12-26"], "2026-12-27").current).toBe(2);
  });

  it("breaks the streak after a missed day", () => {
    expect(computeStreaks(["2026-12-24", "2026-12-25"], "2026-12-27").current).toBe(0);
  });

  it("tracks best streak across gaps", () => {
    const r = computeStreaks(
      ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-10", "2026-12-11"],
      "2026-12-11",
    );
    expect(r.current).toBe(2);
    expect(r.best).toBe(4);
  });
});

describe("buildHeatmap", () => {
  it("returns 12 columns of 7 days ending in the current week", () => {
    const grid = buildHeatmap(["2026-12-27"], "2026-12-27");
    expect(grid).toHaveLength(12);
    expect(grid.every((col) => col.length === 7)).toBe(true);
    const last = grid[11][0];
    expect(last.date).toBe("2026-12-27");
    expect(last.studied).toBe(true);
    expect(grid[11][1].future).toBe(true);
  });
});

describe("computeStats", () => {
  it("summarises lessons, minutes, courses, streaks and weekday", () => {
    const c1 = course("c1");
    const lessons = [
      lesson("l1", { position: 1, duration_seconds: 1200, completed_at: "2026-12-26T10:00:00Z" }),
      lesson("l2", { position: 2, duration_seconds: 600 }),
    ];
    const s = computeStats([c1], lessons, ["2026-12-26"], "UTC", "2026-12-27");
    expect(s.completedLessons).toBe(1);
    expect(s.totalLessons).toBe(2);
    expect(s.completedMinutes).toBe(20);
    expect(s.remainingMinutes).toBe(10);
    expect(s.completedCourses).toBe(0);
    expect(s.currentStreak).toBe(1);
    expect(s.mostProductiveWeekday).toBe(6); // Saturday
    expect(s.weekly).toHaveLength(8);
  });

  it("handles no lessons", () => {
    const s = computeStats([], [], [], "UTC", "2026-12-27");
    expect(s.mostProductiveWeekday).toBeNull();
    expect(s.completedMinutes).toBe(0);
    expect(s.currentStreak).toBe(0);
  });
});

describe("weeklyStats", () => {
  it("buckets completed lessons and minutes by week", () => {
    const c1 = course("c1");
    // Today is Sun 2026-12-27; current week starts Mon 2026-12-21.
    const lessons = [
      lesson("l1", { completed_at: "2026-12-16T10:00:00Z", duration_seconds: 1200 }), // previous week
      lesson("l2", { completed_at: "2026-12-27T10:00:00Z", duration_seconds: 600 }), // current week
    ];
    const buckets = weeklyStats(
      lessons,
      [c1],
      ["2026-12-16", "2026-12-27"],
      "UTC",
      "2026-12-27",
      2,
    );
    expect(buckets).toHaveLength(2);
    expect(buckets[0].weekStart).toBe("2026-12-14");
    expect(buckets[0].completedLessons).toBe(1);
    expect(buckets[0].minutes).toBe(20);
    expect(buckets[1].weekStart).toBe("2026-12-21");
    expect(buckets[1].completedLessons).toBe(1);
    expect(buckets[1].minutes).toBe(10);
    expect(buckets[1].studyDays).toBe(1);
  });
});

describe("planForTargetDate", () => {
  const lessons = [
    { id: "a", position: 1, duration_seconds: 30 * 60 },
    { id: "b", position: 2, duration_seconds: 30 * 60 },
    { id: "c", position: 3, duration_seconds: 30 * 60 },
    { id: "d", position: 4, duration_seconds: 30 * 60 },
  ];

  it("finds the minimum daily minutes that meet the target", () => {
    // 4 x 30min lessons; study days Mon-Fri from Mon 2026-12-28.
    // 30min/day -> 4 study days -> finish Thu 2026-12-31.
    const plan = planForTargetDate(
      lessons,
      { study_days: [1, 2, 3, 4, 5], playback_speed: 1, startDate: "2026-12-28" },
      "2026-12-31",
    );
    expect(plan.reachable).toBe(true);
    expect(plan.requiredDailyMinutes).toBe(30);
    expect(plan.finishDate).toBe("2026-12-31");
  });

  it("clamps the suggestion to at least the longest lesson", () => {
    // A very loose target would otherwise suggest 1m/day via long-session days.
    const plan = planForTargetDate(
      lessons,
      { study_days: [1, 2, 3, 4, 5], playback_speed: 1, startDate: "2026-12-28" },
      "2027-06-30",
    );
    expect(plan.reachable).toBe(true);
    expect(plan.requiredDailyMinutes).toBe(30);
  });

  it("requires more minutes for a tighter target", () => {
    const plan = planForTargetDate(
      lessons,
      { study_days: [1, 2, 3, 4, 5], playback_speed: 1, startDate: "2026-12-28" },
      "2026-12-29",
    );
    expect(plan.reachable).toBe(true);
    // 4 x 30min across 2 days -> 60min/day -> finish Tue 2026-12-29
    expect(plan.requiredDailyMinutes).toBe(60);
    expect(plan.finishDate).toBe("2026-12-29");
  });

  it("marks an impossible target unreachable", () => {
    // Target is before the first study day, so no budget can finish in time.
    const plan = planForTargetDate(
      lessons,
      { study_days: [1], playback_speed: 1, startDate: "2026-12-28" },
      "2026-12-27",
    );
    expect(plan.reachable).toBe(false);
  });

  it("returns empty plan for no lessons", () => {
    const plan = planForTargetDate(
      [],
      { study_days: [1], playback_speed: 1, startDate: "2026-12-28" },
      "2026-12-28",
    );
    expect(plan.finishDate).toBeNull();
    expect(plan.requiredDailyMinutes).toBe(0);
  });
});

describe("export helpers", () => {
  it("builds a backup containing courses and lessons", () => {
    const c1 = course("c1");
    const lessons = [lesson("l1", { position: 1, completed_at: "2026-12-26T10:00:00Z" })];
    const backup = buildBackup([c1], lessons, ["2026-12-26"], "UTC", "Dev", new Date("2026-12-27T00:00:00Z"));
    expect(backup.format).toBe("courseos-backup");
    expect(backup.courses).toHaveLength(1);
    expect(backup.courses[0].lessons).toHaveLength(1);
    expect(backup.study_days).toEqual(["2026-12-26"]);
  });

  it("builds calendar events and an ICS string", () => {
    const c1 = course("c1");
    const lessons = [
      lesson("l1", { position: 1, scheduled_date: "2026-12-28" }),
      lesson("l2", { position: 2, scheduled_date: "2026-12-28" }),
      lesson("l3", { position: 3, scheduled_date: "2026-12-29", completed_at: "2026-12-27T10:00:00Z" }),
    ];
    const events = buildCalendarEvents([c1], lessons, "Asia/Kolkata");
    expect(events).toHaveLength(1);
    expect(events[0].date).toBe("2026-12-28");
    expect(events[0].description).toContain("Lesson l1");
    const ics = eventsToIcs(events);
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("DTSTART;VALUE=DATE:20261228");
    expect(ics).toContain("END:VCALENDAR");
  });
});
