import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** Persist a manual course order (drag/move up/down). */
export async function PATCH(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  let body: { order?: string[] };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  if (!Array.isArray(body.order)) {
    return NextResponse.json({ error: "order must be an array of course ids" }, { status: 400 });
  }

  // Only update courses that belong to the caller.
  const { data: owned } = await supabase
    .from("courses")
    .select("id")
    .eq("user_id", user.id);
  const ownedIds = new Set(((owned ?? []) as { id: string }[]).map((c) => c.id));

  let updated = 0;
  for (let i = 0; i < body.order.length; i++) {
    const id = body.order[i];
    if (!ownedIds.has(id)) continue;
    const { error } = await supabase
      .from("courses")
      .update({ sort_order: i })
      .eq("id", id)
      .eq("user_id", user.id);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    updated += 1;
  }

  return NextResponse.json({ ok: true, updated });
}
