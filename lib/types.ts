export type StudyDay = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface Profile {
  user_id: string;
  time_zone: string;
  display_name?: string | null;
  reminder_time?: string | null;
}

export interface LessonNote {
  user_id: string;
  lesson_id: string;
  body: string;
  updated_at: string;
}

export interface Course {
  id: string;
  user_id: string;
  youtube_playlist_id: string;
  title: string;
  study_days: number[];
  daily_minutes: number;
  playback_speed: number;
  created_at: string;
  api_refreshed_at: string;
  sort_order?: number;
}

export interface Lesson {
  id: string;
  course_id: string;
  user_id: string;
  youtube_video_id: string;
  title: string;
  position: number;
  duration_seconds: number;
  made_for_kids: boolean;
  api_refreshed_at: string;
  scheduled_date: string | null; // YYYY-MM-DD
  last_position_seconds: number;
  completed_at: string | null;
  bookmarked?: boolean;
}

export interface PlaylistLessonInput {
  youtube_video_id: string;
  title: string;
  position: number;
  duration_seconds: number;
  made_for_kids: boolean;
}

export interface CourseSettings {
  study_days: number[];
  daily_minutes: number;
  playback_speed: number;
}

export const MAX_COURSES_PER_USER = 5;
export const MAX_VIDEOS_PER_PLAYLIST = 500;

export function effectiveMinutes(durationSeconds: number, playbackSpeed: number): number {
  return durationSeconds / playbackSpeed / 60;
}
