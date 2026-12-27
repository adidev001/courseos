import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Save profile settings: time zone (FR-2: one setting per user) and the
 * editable display name shown in Settings / greetings.
 * Accepts any subset of { time_zone, display_name }.
 */
export async function PATCH(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  let body: { time_zone?: string; display_name?: string; reminder_time?: string | null };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const updates: Record<string, string | null> = {};

  if (body.time_zone !== undefined) {
    const timeZone = String(body.time_zone).trim();
    try {
      new Intl.DateTimeFormat("en", { timeZone });
    } catch {
      return NextResponse.json({ error: "Invalid time zone" }, { status: 400 });
    }
    updates.time_zone = timeZone;
  }

  if (body.reminder_time !== undefined) {
    const value = body.reminder_time === null ? null : String(body.reminder_time).trim();
    if (value !== null && !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) {
      return NextResponse.json({ error: "Reminder time must be HH:MM (24h)." }, { status: 400 });
    }
    updates.reminder_time = value;
  }

  if (body.display_name !== undefined) {
    const name = String(body.display_name).trim().replace(/\s+/g, " ");
    if (name.length === 0) {
      return NextResponse.json({ error: "Name can't be empty." }, { status: 400 });
    }
    if (name.length > 40) {
      return NextResponse.json({ error: "Name must be 40 characters or fewer." }, { status: 400 });
    }
    updates.display_name = name;
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "Nothing to update" }, { status: 400 });
  }

  // The profile row is created by a trigger on signup; upsert only the touched
  // columns without clobbering the other setting.
  const { data: existing } = await supabase
    .from("profiles")
    .select("time_zone")
    .eq("user_id", user.id)
    .maybeSingle();

  if (existing) {
    const { error } = await supabase
      .from("profiles")
      .update(updates)
      .eq("user_id", user.id);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  } else {
    const { error } = await supabase
      .from("profiles")
      .insert({ user_id: user.id, time_zone: (updates.time_zone as string | undefined) ?? "UTC", ...updates });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true, ...updates });
}
