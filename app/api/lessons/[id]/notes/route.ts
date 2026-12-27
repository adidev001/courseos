import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** Read / save the note for one lesson (owner-only via RLS). */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const { data } = await supabase
    .from("lesson_notes")
    .select("body, updated_at")
    .eq("user_id", user.id)
    .eq("lesson_id", id)
    .maybeSingle();

  return NextResponse.json({ body: data?.body ?? "", updated_at: data?.updated_at ?? null });
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  let body: { body?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const text = String(body.body ?? "").slice(0, 20000);

  // Verify the lesson belongs to the user (also enforced by FK + RLS).
  const { data: lesson } = await supabase
    .from("lessons")
    .select("id")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!lesson) return NextResponse.json({ error: "Lesson not found" }, { status: 404 });

  if (text.trim() === "") {
    await supabase.from("lesson_notes").delete().eq("user_id", user.id).eq("lesson_id", id);
    return NextResponse.json({ ok: true, body: "" });
  }

  const { error } = await supabase
    .from("lesson_notes")
    .upsert(
      { user_id: user.id, lesson_id: id, body: text, updated_at: new Date().toISOString() },
      { onConflict: "user_id,lesson_id" },
    );
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true, body: text });
}
