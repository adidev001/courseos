import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

/** For Server Components: returns the Supabase client, user, and user's profile settings. */
export async function requireUser() {
  const cookieStore = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll() {
          // Server Components cannot set cookies; middleware handles refresh.
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("time_zone, display_name")
    .eq("user_id", user.id)
    .maybeSingle();

  const fallbackName =
    (user.user_metadata?.full_name as string | undefined) ||
    (user.email ?? "").split("@")[0] ||
    "there";

  return {
    supabase,
    user,
    timeZone: profile?.time_zone ?? "UTC",
    displayName: (profile?.display_name as string | null)?.trim() || fallbackName,
  };
}
