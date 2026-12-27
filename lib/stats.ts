import { addDays, dateInTimeZone, parseDate, weekday } from "./dates";
import type { Course, Lesson } from "./types";
import { effectiveMinutes } from "./types";

export interface StreakInfo {
  current: number;
  best: number;
  totalDays: number;
}

/** Current streak (counting back from today or yesterday) and best streak. */
export function computeStreaks(studyDays: string[], today: string): StreakInfo {
  const set = new Set(studyDays);
  const sorted = [...set].sort();

  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of sorted) {
    if (prev && addDays(prev, 1) === d) run += 1;
    else run = 1;
    if (run > best) best = run;
    prev = d;
  }

  // A streak is still "current" if today hasn't been studied yet but yesterday was.
  let cursor = set.has(today) ? today : addDays(today, -1);
  let current = 0;
  while (set.has(cursor)) {
    current += 1;
    cursor = addDays(cursor, -1);
  }

  return { current, best, totalDays: set.size };
}

export interface HeatmapCell {
  date: string;
  studied: boolean;
  future: boolean;
}

/**
 * GitHub-style contribution grid: `weeks` columns, each 7 days (Sun..Sat),
 * ending with the week containing `today`.
 */
export function buildHeatmap(studyDays: string[], today: string, weeks = 12): HeatmapCell[][] {
  const set = new Set(studyDays);
  const endSunday = addDays(today, -weekday(today));
  const start = addDays(endSunday, -(weeks - 1) * 7);

  const columns: HeatmapCell[][] = [];
  for (let w = 0; w < weeks; w++) {
    const col: HeatmapCell[] = [];
    for (let d = 0; d < 7; d++) {
      const date = addDays(start, w * 7 + d);
      const future = date > today;
      col.push({ date, studied: !future && set.has(date), future });
    }
    columns.push(col);
  }
  return columns;
}

export interface WeeklyBucket {
  /** ISO date of the Monday starting the week. */
  weekStart: string;
  completedLessons: number;
  minutes: number;
  studyDays: number;
}

/** Lessons completed + study days per week for the last `weeks` weeks. */
export function weeklyStats(
  lessons: Lesson[],
  courses: Course[],
  studyDays: string[],
  timeZone: string,
  today: string,
  weeks = 8,
): WeeklyBucket[] {
  const courseById = new Map(courses.map((c) => [c.id, c]));
  const completedByDate = new Map<string, number>();
  const minutesByDate = new Map<string, number>();
  for (const l of lessons) {
    if (!l.completed_at) continue;
    const date = dateInTimeZone(l.completed_at, timeZone);
    const course = courseById.get(l.course_id);
    const minutes = course
      ? effectiveMinutes(l.duration_seconds, course.playback_speed)
      : l.duration_seconds / 60;
    completedByDate.set(date, (completedByDate.get(date) ?? 0) + 1);
    minutesByDate.set(date, (minutesByDate.get(date) ?? 0) + minutes);
  }
  const studySet = new Set(studyDays);

  // Monday of the current week (weekday: 0=Sun -> offset 6, 1=Mon -> 0, ...).
  const todayWeekday = weekday(today);
  const mondayOffset = todayWeekday === 0 ? 6 : todayWeekday - 1;
  const currentMonday = addDays(today, -mondayOffset);

  const buckets: WeeklyBucket[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const weekStart = addDays(currentMonday, -i * 7);
    let completedLessons = 0;
    let minutes = 0;
    let studyCount = 0;
    for (let d = 0; d < 7; d++) {
      const date = addDays(weekStart, d);
      if (date > today) break;
      completedLessons += completedByDate.get(date) ?? 0;
      minutes += minutesByDate.get(date) ?? 0;
      if (studySet.has(date)) studyCount += 1;
    }
    buckets.push({ weekStart, completedLessons, minutes, studyDays: studyCount });
  }
  return buckets;
}

export interface StatsSummary {
  completedLessons: number;
  totalLessons: number;
  completedMinutes: number;
  remainingMinutes: number;
  completedCourses: number;
  totalCourses: number;
  studyDays: number;
  currentStreak: number;
  bestStreak: number;
  mostProductiveWeekday: number | null;
  weekly: WeeklyBucket[];
}

export function computeStats(
  courses: Course[],
  lessons: Lesson[],
  studyDays: string[],
  timeZone: string,
  today: string,
): StatsSummary {
  const courseById = new Map(courses.map((c) => [c.id, c]));
  const minutesOf = (l: Lesson) => {
    const c = courseById.get(l.course_id);
    return c ? effectiveMinutes(l.duration_seconds, c.playback_speed) : l.duration_seconds / 60;
  };

  const completed = lessons.filter((l) => l.completed_at !== null);
  const completedMinutes = completed.reduce((sum, l) => sum + minutesOf(l), 0);
  const remainingMinutes = lessons
    .filter((l) => l.completed_at === null)
    .reduce((sum, l) => sum + minutesOf(l), 0);

  const completedCourses = courses.filter((c) => {
    const cl = lessons.filter((l) => l.course_id === c.id);
    return cl.length > 0 && cl.every((l) => l.completed_at !== null);
  }).length;

  // Completed lessons by weekday (in the user's time zone).
  const weekdayCounts = new Array<number>(7).fill(0);
  for (const l of completed) {
    if (!l.completed_at) continue;
    weekdayCounts[weekday(dateInTimeZone(l.completed_at, timeZone))] += 1;
  }
  let mostProductiveWeekday: number | null = null;
  let maxCount = 0;
  for (let day = 0; day < weekdayCounts.length; day++) {
    if (weekdayCounts[day] > maxCount) {
      maxCount = weekdayCounts[day];
      mostProductiveWeekday = day;
    }
  }

  const streaks = computeStreaks(studyDays, today);

  return {
    completedLessons: completed.length,
    totalLessons: lessons.length,
    completedMinutes,
    remainingMinutes,
    completedCourses,
    totalCourses: courses.length,
    studyDays: streaks.totalDays,
    currentStreak: streaks.current,
    bestStreak: streaks.best,
    mostProductiveWeekday,
    weekly: weeklyStats(lessons, courses, studyDays, timeZone, today),
  };
}

/** Parse a YYYY-MM-DD date to a UTC-noon Date, re-exported for convenience. */
export function startOfDay(date: string): Date {
  return parseDate(date);
}
