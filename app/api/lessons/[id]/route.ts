import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { todayInTimeZone } from "@/lib/dates";

/**
 * FR-5 player actions:
 *  - progress: save last_position_seconds
 *  - complete: mark completed (ENDED or "Mark complete")
 *  - undo: clear completed_at and set scheduled_date = today
 *  - study_day: record a study day when playback starts
 */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  let body: { action?: string; position?: number; bookmarked?: boolean };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const { data: lesson } = await supabase
    .from("lessons")
    .select("id, course_id, user_id, last_position_seconds, completed_at, scheduled_date")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!lesson) return NextResponse.json({ error: "Lesson not found" }, { status: 404 });

  const { data: profile } = await supabase
    .from("profiles")
    .select("time_zone")
    .eq("user_id", user.id)
    .maybeSingle();
  const today = todayInTimeZone(profile?.time_zone ?? "UTC");

  switch (body.action) {
    case "bookmark": {
      const { error } = await supabase
        .from("lessons")
        .update({ bookmarked: !!body.bookmarked })
        .eq("id", id)
        .eq("user_id", user.id);
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true, bookmarked: !!body.bookmarked });
    }

    case "progress": {
      const position = Math.max(0, Math.round(Number(body.position) || 0));
      const { error } = await supabase
        .from("lessons")
        .update({ last_position_seconds: position })
        .eq("id", id)
        .eq("user_id", user.id);
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true });
    }

    case "complete": {
      if (lesson.completed_at) return NextResponse.json({ ok: true, completed_at: lesson.completed_at });
      const completedAt = new Date().toISOString();
      const { error } = await supabase
        .from("lessons")
        .update({ completed_at: completedAt })
        .eq("id", id)
        .eq("user_id", user.id);
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      // Early completion does not move other lessons (FR-5).
      return NextResponse.json({ ok: true, completed_at: completedAt });
    }

    case "undo": {
      const { error } = await supabase
        .from("lessons")
        .update({ completed_at: null, scheduled_date: today })
        .eq("id", id)
        .eq("user_id", user.id);
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true, scheduled_date: today });
    }

    case "study_day": {
      const { error } = await supabase
        .from("study_days")
        .upsert({ user_id: user.id, date: today }, { onConflict: "user_id,date" });
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true, date: today });
    }

    default:
      return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  }
}
