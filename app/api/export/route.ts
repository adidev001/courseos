import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getCourses, getLessons, getStudyDays } from "@/lib/data";
import { buildBackup } from "@/lib/export";

/** Read-only: download a JSON backup of the signed-in user's data. */
export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const [courses, lessons, studyDays, profile] = await Promise.all([
    getCourses(supabase, user.id),
    getLessons(supabase, user.id),
    getStudyDays(supabase, user.id),
    supabase.from("profiles").select("time_zone, display_name").eq("user_id", user.id).maybeSingle(),
  ]);

  const backup = buildBackup(
    courses,
    lessons,
    studyDays,
    profile.data?.time_zone ?? "UTC",
    profile.data?.display_name ?? "",
  );

  return new NextResponse(JSON.stringify(backup, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="courseos-backup.json"`,
      "Cache-Control": "no-store",
    },
  });
}
