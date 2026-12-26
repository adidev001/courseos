import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { importPlaylist, parsePlaylistId, YouTubeError } from "@/lib/youtube";
import { MAX_COURSES_PER_USER, MAX_VIDEOS_PER_PLAYLIST } from "@/lib/types";

/** FR-1/FR-2: fetch playlist metadata so the add form can preview the schedule. */
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  let body: { playlist?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const playlistId = parsePlaylistId(body.playlist ?? "");
  if (!playlistId) {
    return NextResponse.json({ error: "That doesn't look like a YouTube playlist link or ID." }, { status: 400 });
  }

  const { count: courseCount } = await supabase
    .from("courses")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id);
  if ((courseCount ?? 0) >= MAX_COURSES_PER_USER) {
    return NextResponse.json({ error: "You've reached the 5-course limit." }, { status: 400 });
  }

  const { data: existing } = await supabase
    .from("courses")
    .select("id")
    .eq("user_id", user.id)
    .eq("youtube_playlist_id", playlistId)
    .maybeSingle();
  if (existing) {
    return NextResponse.json({ error: "You already have this playlist." }, { status: 400 });
  }

  try {
    const imported = await importPlaylist(playlistId);
    if (imported.lessons.length === 0) {
      return NextResponse.json(
        { error: "No importable videos found in this playlist.", skippedCount: imported.skippedCount },
        { status: 400 },
      );
    }
    if (imported.lessons.length > MAX_VIDEOS_PER_PLAYLIST) {
      return NextResponse.json(
        { error: `This playlist has ${imported.lessons.length} videos. The limit is 500.` },
        { status: 400 },
      );
    }
    return NextResponse.json({
      playlistId,
      title: imported.playlist.title,
      lessonCount: imported.lessons.length,
      skippedCount: imported.skippedCount,
      lessons: imported.lessons.map((l) => ({
        id: String(l.position),
        position: l.position,
        duration_seconds: l.duration_seconds,
      })),
    });
  } catch (e) {
    if (e instanceof YouTubeError) {
      const status = e.code === "quota" ? 503 : e.code === "unknown" ? 502 : 400;
      return NextResponse.json({ error: e.message }, { status });
    }
    return NextResponse.json({ error: "Could not reach YouTube. Try again." }, { status: 502 });
  }
}
