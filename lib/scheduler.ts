import { addDays, nextStudyDate, weekday } from "./dates";
import type { CourseSettings } from "./types";

export interface SchedulableLesson {
  id: string;
  position: number;
  duration_seconds: number;
}

export interface ScheduleOptions extends CourseSettings {
  /** First date that may receive lessons (YYYY-MM-DD, user's local today). */
  startDate: string;
}

export interface ScheduleResult {
  /** lesson id -> scheduled date (YYYY-MM-DD). Unfinished lessons only. */
  dates: Map<string, string>;
  /** Lesson ids that exceed the daily budget and sit alone on their day. */
  longSessionLessonIds: Set<string>;
  finishDate: string | null;
  /** Minutes scheduled per weekday (0-6), keyed by weekday. */
  minutesByWeekday: Record<number, number>;
}

function effectiveMinutes(lesson: SchedulableLesson, speed: number): number {
  return lesson.duration_seconds / speed / 60;
}

/**
 * FR-2 planning engine. Lessons are placed in `position` order, never split,
 * filling each study day until the next lesson would exceed the daily budget.
 * A lesson longer than the budget gets its own day (marked "long session").
 *
 * The input must contain only the lessons that still need a date (unfinished
 * lessons). Completed lessons are never passed here, so they can never move.
 */
export function scheduleLessons(
  lessons: SchedulableLesson[],
  options: ScheduleOptions,
): ScheduleResult {
  const { study_days, daily_minutes, playback_speed, startDate } = options;
  const sorted = [...lessons].sort((a, b) => a.position - b.position);
  const dates = new Map<string, string>();
  const longSessionLessonIds = new Set<string>();
  const minutesByWeekday: Record<number, number> = {};

  if (sorted.length === 0) {
    return { dates, longSessionLessonIds, finishDate: null, minutesByWeekday };
  }

  const studyDaySet = new Set(study_days);
  let currentDate = nextStudyDate(startDate, study_days);
  let usedMinutes = 0;
  let lessonsToday = 0;

  const advanceDay = () => {
    currentDate = nextStudyDate(addDays(currentDate, 1), study_days);
    usedMinutes = 0;
    lessonsToday = 0;
  };

  for (const lesson of sorted) {
    const minutes = effectiveMinutes(lesson, playback_speed);

    if (minutes > daily_minutes) {
      // A long lesson gets its own day.
      if (lessonsToday > 0) advanceDay();
      dates.set(lesson.id, currentDate);
      longSessionLessonIds.add(lesson.id);
      minutesByWeekday[weekday(currentDate)] =
        (minutesByWeekday[weekday(currentDate)] ?? 0) + minutes;
      advanceDay();
      continue;
    }

    if (lessonsToday > 0 && usedMinutes + minutes > daily_minutes) {
      advanceDay();
    }

    dates.set(lesson.id, currentDate);
    usedMinutes += minutes;
    lessonsToday += 1;
    minutesByWeekday[weekday(currentDate)] =
      (minutesByWeekday[weekday(currentDate)] ?? 0) + minutes;
  }

  return {
    dates,
    longSessionLessonIds,
    finishDate: currentDate,
    minutesByWeekday,
  };
}

/**
 * Minutes per weekday for a full course (used when adding/editing a course to
 * show the combined minutes for each weekday, FR-2).
 */
export function minutesByWeekdayForLessons(
  lessons: SchedulableLesson[],
  options: ScheduleOptions,
): Record<number, number> {
  return scheduleLessons(lessons, options).minutesByWeekday;
}

/**
 * FR-6 / settings changes: reschedule only unfinished lessons from today.
 * Completed lessons keep their dates and never move.
 */
export function rescheduleUnfinished<T extends SchedulableLesson & { completed_at: string | null; scheduled_date: string | null }>(
  lessons: T[],
  options: ScheduleOptions,
): { updates: { id: string; scheduled_date: string }[]; finishDate: string | null; oldFinishDate: string | null } {
  const unfinished = lessons.filter((l) => l.completed_at === null);
  const result = scheduleLessons(unfinished, options);
  const updates = unfinished
    .filter((l) => result.dates.get(l.id) !== l.scheduled_date)
    .map((l) => ({ id: l.id, scheduled_date: result.dates.get(l.id)! }));

  const oldDates = lessons
    .map((l) => l.scheduled_date)
    .filter((d): d is string => d !== null)
    .sort();
  const oldFinishDate = oldDates.length > 0 ? oldDates[oldDates.length - 1] : null;

  return { updates, finishDate: result.finishDate, oldFinishDate };
}

/** Projected finish date for a course from today, without changing anything. */
export function projectedFinishDate(
  lessons: SchedulableLesson[],
  options: ScheduleOptions,
): string | null {
  return scheduleLessons(lessons, options).finishDate;
}

/** Whether a scheduled day is a "long session" day (single lesson over budget). */
export function isLongSessionDay(
  lessonsOnDay: SchedulableLesson[],
  dailyMinutes: number,
  speed: number,
): boolean {
  if (lessonsOnDay.length !== 1) return false;
  return effectiveMinutes(lessonsOnDay[0], speed) > dailyMinutes;
}

export function totalEffectiveMinutes(
  lessons: SchedulableLesson[],
  speed: number,
): number {
  return lessons.reduce((sum, l) => sum + effectiveMinutes(l, speed), 0);
}

export interface TargetPlan {
  /** Minimum daily minutes that would finish on or before the target date. */
  requiredDailyMinutes: number;
  /** Projected finish date at that daily budget (null if no lessons). */
  finishDate: string | null;
  /** Whether the target is reachable at all (e.g. target date in the past). */
  reachable: boolean;
}

/**
 * Deadline mode (read-only): the smallest daily minute budget (binary search)
 * that finishes the unfinished lessons on or before `targetDate`.
 */
export function planForTargetDate(
  lessons: SchedulableLesson[],
  options: Omit<ScheduleOptions, "daily_minutes">,
  targetDate: string,
): TargetPlan {
  if (lessons.length === 0) {
    return { requiredDailyMinutes: 0, finishDate: null, reachable: true };
  }

  const finishAt = (dailyMinutes: number) =>
    scheduleLessons(lessons, { ...options, daily_minutes: dailyMinutes }).finishDate;

  const maxLesson = Math.max(...lessons.map((l) => effectiveMinutes(l, options.playback_speed)));
  const totalMinutes = totalEffectiveMinutes(lessons, options.playback_speed);
  // Upper bound: put everything on the first study day.
  const upper = Math.max(1, Math.ceil(totalMinutes));
  const finishAtMax = finishAt(upper);
  if (!finishAtMax || finishAtMax > targetDate) {
    return { requiredDailyMinutes: upper, finishDate: finishAtMax, reachable: false };
  }

  let lo = 1;
  let hi = upper;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    const finish = finishAt(mid);
    if (finish && finish <= targetDate) hi = mid;
    else lo = mid + 1;
  }
  // Below the longest lesson every lesson becomes a lone "long session" day,
  // which would report an unrealistically tiny budget (e.g. 1m/day). Suggest at
  // least the longest lesson so the plan doesn't rely on that quirk.
  const required = Math.max(lo, Math.ceil(maxLesson));
  const finishDate = finishAt(required);
  return {
    requiredDailyMinutes: required,
    finishDate,
    reachable: finishDate !== null && finishDate <= targetDate,
  };
}
