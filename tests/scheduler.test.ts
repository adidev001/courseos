import { describe, expect, it } from "vitest";
import { scheduleLessons, rescheduleUnfinished, projectedFinishDate } from "@/lib/scheduler";
import { todayInTimeZone } from "@/lib/dates";

const lesson = (id: string, position: number, minutes: number) => ({
  id,
  position,
  duration_seconds: minutes * 60,
});

describe("scheduleLessons (FR-2)", () => {
  it("fills a study day until the next lesson would exceed the budget", () => {
    // 30-min budget, 20-min lessons -> one per day.
    const result = scheduleLessons([lesson("a", 1, 20), lesson("b", 2, 20), lesson("c", 3, 20)], {
      study_days: [1, 2, 3, 4, 5],
      daily_minutes: 30,
      playback_speed: 1,
      startDate: "2026-12-28", // Monday
    });
    expect(result.dates.get("a")).toBe("2026-12-28");
    expect(result.dates.get("b")).toBe("2026-12-29");
    expect(result.dates.get("c")).toBe("2026-12-30");
    expect(result.finishDate).toBe("2026-12-30");
  });

  it("packs several lessons into one day when they fit", () => {
    // 60-min budget, 3x 20-min lessons -> all on day one.
    const result = scheduleLessons([lesson("a", 1, 20), lesson("b", 2, 20), lesson("c", 3, 20)], {
      study_days: [1],
      daily_minutes: 60,
      playback_speed: 1,
      startDate: "2026-12-28",
    });
    expect(result.dates.get("a")).toBe("2026-12-28");
    expect(result.dates.get("b")).toBe("2026-12-28");
    expect(result.dates.get("c")).toBe("2026-12-28");
  });

  it("skips non-study days and rest days", () => {
    // Only Mon/Wed/Fri. Start Monday -> next lessons go to Wednesday and Friday.
    const result = scheduleLessons([lesson("a", 1, 20), lesson("b", 2, 20), lesson("c", 3, 20), lesson("d", 4, 20)], {
      study_days: [1, 3, 5],
      daily_minutes: 30,
      playback_speed: 1,
      startDate: "2026-12-28", // Monday
    });
    expect(result.dates.get("a")).toBe("2026-12-28");
    expect(result.dates.get("b")).toBe("2026-12-30");
    expect(result.dates.get("c")).toBe("2027-01-01");
    expect(result.dates.get("d")).toBe("2027-01-04");
  });

  it("moves the start date forward if today is a rest day", () => {
    // 2026-12-27 is Sunday; only Mondays are study days.
    const result = scheduleLessons([lesson("a", 1, 20)], {
      study_days: [1],
      daily_minutes: 30,
      playback_speed: 1,
      startDate: "2026-12-27",
    });
    expect(result.dates.get("a")).toBe("2026-12-28");
  });

  it("gives a lesson longer than the budget its own day and marks it long session", () => {
    // 60-min budget, a 90-min lesson, then a 30-min lesson.
    const result = scheduleLessons([lesson("a", 1, 90), lesson("b", 2, 30)], {
      study_days: [1, 2, 3],
      daily_minutes: 60,
      playback_speed: 1,
      startDate: "2026-12-28",
    });
    expect(result.dates.get("a")).toBe("2026-12-28");
    expect(result.longSessionLessonIds.has("a")).toBe(true);
    expect(result.dates.get("b")).toBe("2026-12-29");
    expect(result.longSessionLessonIds.has("b")).toBe(false);
  });

  it("starts a long lesson on a fresh day if the day already has lessons", () => {
    // 60-min budget: 20-min lesson fills day 1, then a 90-min lesson gets day 2 alone.
    const result = scheduleLessons([lesson("a", 1, 20), lesson("b", 2, 90)], {
      study_days: [1, 2],
      daily_minutes: 60,
      playback_speed: 1,
      startDate: "2026-12-28",
    });
    expect(result.dates.get("a")).toBe("2026-12-28");
    expect(result.dates.get("b")).toBe("2026-12-29");
  });

  it("divides duration by playback speed (effective time)", () => {
    // 40-min video at 2x = 20 effective minutes; 60-min budget fits 3 of them.
    const result = scheduleLessons([lesson("a", 1, 40), lesson("b", 2, 40), lesson("c", 3, 40)], {
      study_days: [1],
      daily_minutes: 60,
      playback_speed: 2,
      startDate: "2026-12-28",
    });
    expect(result.dates.get("a")).toBe("2026-12-28");
    expect(result.dates.get("b")).toBe("2026-12-28");
    expect(result.dates.get("c")).toBe("2026-12-28");
  });

  it("keeps lessons in position order even if input is unsorted", () => {
    const result = scheduleLessons([lesson("c", 3, 20), lesson("a", 1, 20), lesson("b", 2, 20)], {
      study_days: [1, 2, 3],
      daily_minutes: 30,
      playback_speed: 1,
      startDate: "2026-12-28",
    });
    expect(result.dates.get("a")).toBe("2026-12-28");
    expect(result.dates.get("b")).toBe("2026-12-29");
    expect(result.dates.get("c")).toBe("2026-12-30");
  });

  it("returns null finish date for an empty course", () => {
    const result = scheduleLessons([], {
      study_days: [1],
      daily_minutes: 30,
      playback_speed: 1,
      startDate: "2026-12-28",
    });
    expect(result.finishDate).toBeNull();
  });
});

describe("rescheduleUnfinished (FR-6 / settings changes)", () => {
  it("never moves completed lessons and reschedules unfinished ones from today", () => {
    const lessons = [
      { id: "a", position: 1, duration_seconds: 20 * 60, completed_at: "2026-12-25T10:00:00Z", scheduled_date: "2026-12-24" },
      { id: "b", position: 2, duration_seconds: 20 * 60, completed_at: null, scheduled_date: "2026-12-25" },
      { id: "c", position: 3, duration_seconds: 20 * 60, completed_at: null, scheduled_date: "2026-12-26" },
    ];
    const result = rescheduleUnfinished(lessons, {
      study_days: [1, 2, 3, 4, 5],
      daily_minutes: 30,
      playback_speed: 1,
      startDate: "2026-12-28", // Monday
    });
    // Completed lesson a keeps its date.
    expect(result.updates.find((u) => u.id === "a")).toBeUndefined();
    expect(result.updates.find((u) => u.id === "b")?.scheduled_date).toBe("2026-12-28");
    expect(result.updates.find((u) => u.id === "c")?.scheduled_date).toBe("2026-12-29");
    expect(result.oldFinishDate).toBe("2026-12-26");
    expect(result.finishDate).toBe("2026-12-29");
  });

  it("does not move other lessons when an earlier lesson is completed early", () => {
    // b was completed early (before its scheduled date). c keeps its date.
    const lessons = [
      { id: "a", position: 1, duration_seconds: 20 * 60, completed_at: "2026-12-28T10:00:00Z", scheduled_date: "2026-12-28" },
      { id: "b", position: 2, duration_seconds: 20 * 60, completed_at: "2026-12-28T10:30:00Z", scheduled_date: "2026-12-29" },
      { id: "c", position: 3, duration_seconds: 20 * 60, completed_at: null, scheduled_date: "2026-12-30" },
    ];
    const result = rescheduleUnfinished(lessons, {
      study_days: [1, 2, 3, 4, 5],
      daily_minutes: 30,
      playback_speed: 1,
      startDate: "2026-12-29",
    });
    // Only unfinished lesson c is considered; it lands on today (startDate).
    expect(result.updates).toEqual([{ id: "c", scheduled_date: "2026-12-29" }]);
  });
});

describe("todayInTimeZone", () => {
  it("uses the user's time zone rather than UTC", () => {
    // 2026-12-26 23:30 UTC is already 2026-12-27 in Tokyo.
    const now = new Date("2026-12-26T23:30:00Z");
    expect(todayInTimeZone("Asia/Tokyo", now)).toBe("2026-12-27");
    expect(todayInTimeZone("America/Los_Angeles", now)).toBe("2026-12-26");
  });
});

describe("projectedFinishDate", () => {
  it("returns the finish date without mutating lessons", () => {
    const lessons = [lesson("a", 1, 20), lesson("b", 2, 20)];
    expect(projectedFinishDate(lessons, { study_days: [1], daily_minutes: 30, playback_speed: 1, startDate: "2026-12-28" })).toBe("2027-01-04");
  });
});
