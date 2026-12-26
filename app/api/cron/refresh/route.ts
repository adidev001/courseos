import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchVideoStatuses } from "@/lib/youtube";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Section 5 daily refresh job (Vercel cron):
 * - refreshes rows with api_refreshed_at older than 25 days
 * - removes videos that are no longer available
 * - deletes stored API data that could not be refreshed before 30 days
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const auth = request.headers.get("authorization");
    if (auth !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const admin = createAdminClient();
  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;
  const staleCutoff = new Date(now - 25 * day).toISOString();
  const expireCutoff = new Date(now - 30 * day).toISOString();

  const summary = { refreshedCourses: 0, refreshedLessons: 0, removedLessons: 0, expiredCourses: 0 };

  // Refresh stale courses.
  const { data: staleCourses } = await admin
    .from("courses")
    .select("id, user_id")
    .lt("api_refreshed_at", staleCutoff);

  for (const course of staleCourses ?? []) {
    const { data: lessons } = await admin
      .from("lessons")
      .select("id, youtube_video_id")
      .eq("course_id", course.id);

    const lessonRows = lessons ?? [];
    try {
      const statuses = await fetchVideoStatuses(lessonRows.map((l) => l.youtube_video_id));
      const nowIso = new Date().toISOString();
      for (const lesson of lessonRows) {
        const status = statuses.get(lesson.youtube_video_id);
        if (status?.available) {
          await admin
            .from("lessons")
            .update({
              title: status.title,
              duration_seconds: status.durationSeconds,
              made_for_kids: status.madeForKids,
              api_refreshed_at: nowIso,
            })
            .eq("id", lesson.id);
          summary.refreshedLessons += 1;
        } else {
          // Unavailable video: remove it.
          await admin.from("lessons").delete().eq("id", lesson.id);
          summary.removedLessons += 1;
        }
      }
      await admin
        .from("courses")
        .update({ api_refreshed_at: nowIso })
        .eq("id", course.id);
      summary.refreshedCourses += 1;
    } catch {
      // Quota or network error: leave existing data usable (NFR).
    }
  }

  // Any stored YouTube API data not refreshed within 30 days must be deleted.
  const { data: expiredCourses } = await admin
    .from("courses")
    .select("id")
    .lt("api_refreshed_at", expireCutoff);
  for (const course of expiredCourses ?? []) {
    await admin.from("courses").delete().eq("id", course.id);
    summary.expiredCourses += 1;
  }

  return NextResponse.json(summary);
}
