import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getCourses, getLessons } from "@/lib/data";
import { buildCalendarEvents, eventsToIcs } from "@/lib/export";

/** Read-only: download scheduled unfinished lessons as an .ics calendar. */
export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const [courses, lessons, profile] = await Promise.all([
    getCourses(supabase, user.id),
    getLessons(supabase, user.id),
    supabase.from("profiles").select("time_zone").eq("user_id", user.id).maybeSingle(),
  ]);

  const events = buildCalendarEvents(courses, lessons, profile.data?.time_zone ?? "UTC");
  const ics = eventsToIcs(events);

  return new NextResponse(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="courseos-schedule.ics"`,
      "Cache-Control": "no-store",
    },
  });
}
