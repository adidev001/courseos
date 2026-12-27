import { addDays, formatMinutes, parseDate, formatDate, todayInTimeZone } from "./dates";
import type { Course, Lesson } from "./types";
import { effectiveMinutes } from "./types";

export interface BackupCourse {
  youtube_playlist_id: string;
  title: string;
  study_days: number[];
  daily_minutes: number;
  playback_speed: number;
  created_at: string;
  lessons: {
    youtube_video_id: string;
    title: string;
    position: number;
    duration_seconds: number;
    made_for_kids: boolean;
    scheduled_date: string | null;
    last_position_seconds: number;
    completed_at: string | null;
  }[];
}

export interface Backup {
  format: "courseos-backup";
  version: 1;
  exported_at: string;
  time_zone: string;
  display_name: string;
  courses: BackupCourse[];
  study_days: string[];
}

/** Build a portable JSON backup of everything the user owns (read-only). */
export function buildBackup(
  courses: Course[],
  lessons: Lesson[],
  studyDays: string[],
  timeZone: string,
  displayName: string,
  now: Date = new Date(),
): Backup {
  const lessonsByCourse = new Map<string, Lesson[]>();
  for (const l of lessons) {
    const list = lessonsByCourse.get(l.course_id) ?? [];
    list.push(l);
    lessonsByCourse.set(l.course_id, list);
  }

  return {
    format: "courseos-backup",
    version: 1,
    exported_at: now.toISOString(),
    time_zone: timeZone,
    display_name: displayName,
    courses: courses.map((c) => ({
      youtube_playlist_id: c.youtube_playlist_id,
      title: c.title,
      study_days: [...c.study_days].sort(),
      daily_minutes: c.daily_minutes,
      playback_speed: c.playback_speed,
      created_at: c.created_at,
      lessons: (lessonsByCourse.get(c.id) ?? [])
        .sort((a, b) => a.position - b.position)
        .map((l) => ({
          youtube_video_id: l.youtube_video_id,
          title: l.title,
          position: l.position,
          duration_seconds: l.duration_seconds,
          made_for_kids: l.made_for_kids,
          scheduled_date: l.scheduled_date,
          last_position_seconds: l.last_position_seconds,
          completed_at: l.completed_at,
        })),
    })),
    study_days: [...studyDays].sort(),
  };
}

export interface CalendarEvent {
  uid: string;
  date: string;
  summary: string;
  description: string;
  minutes: number;
}

/** One all-day-ish event per scheduled day with the lessons due that day. */
export function buildCalendarEvents(
  courses: Course[],
  lessons: Lesson[],
  timeZone: string,
): CalendarEvent[] {
  const courseById = new Map(courses.map((c) => [c.id, c]));
  const byDate = new Map<string, { summary: string[]; minutes: number }>();

  for (const l of lessons) {
    if (l.completed_at !== null || !l.scheduled_date) continue;
    const course = courseById.get(l.course_id);
    if (!course) continue;
    const entry = byDate.get(l.scheduled_date) ?? { summary: [], minutes: 0 };
    entry.summary.push(`${l.position}. ${l.title} (${course.title})`);
    entry.minutes += effectiveMinutes(l.duration_seconds, course.playback_speed);
    byDate.set(l.scheduled_date, entry);
  }

  return [...byDate.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, entry]) => ({
      uid: `courseos-${date}-${timeZone.replace(/[^a-z0-9]/gi, "")}`,
      date,
      summary: `CourseOS · ${entry.summary.length} lesson${entry.summary.length === 1 ? "" : "s"} (${formatMinutes(entry.minutes)})`,
      description: entry.summary.join("\n"),
      minutes: entry.minutes,
    }));
}

/** Serialise events as an RFC 5545 .ics calendar. */
export function eventsToIcs(events: CalendarEvent[], calendarName = "CourseOS"): string {
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//CourseOS//Study Plan//EN",
    "CALSCALE:GREGORIAN",
    `X-WR-CALNAME:${calendarName}`,
  ];

  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  for (const ev of events) {
    const next = addDays(ev.date, 1);
    const start = formatDate(parseDate(ev.date)).replace(/-/g, "");
    const end = formatDate(parseDate(next)).replace(/-/g, "");
    lines.push(
      "BEGIN:VEVENT",
      `UID:${ev.uid}@courseos`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${start}`,
      `DTEND;VALUE=DATE:${end}`,
      `SUMMARY:${escapeIcs(ev.summary)}`,
      `DESCRIPTION:${escapeIcs(ev.description)}`,
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

function escapeIcs(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
}

/** Today's date is needed by some callers; re-export to avoid deep imports. */
export { todayInTimeZone };
