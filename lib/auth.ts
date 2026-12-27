import { cache } from "react";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getJwks } from "@/lib/supabase/jwks";

export interface AppUser {
  id: string;
  email: string | null;
  user_metadata: Record<string, unknown>;
}

/**
 * For Server Components: returns the Supabase client, user, and the user's
 * profile settings.
 *
 * - Wrapped in React.cache so the layout and the page in the same render pass
 *   share a single session check + profile query.
 * - Uses auth.getClaims(), which verifies the JWT locally against the project
 *   JWKS instead of making a network round-trip to the Auth server on every
 *   navigation.
 */
export const requireUser = cache(async () => {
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

  const jwks = await getJwks();
  const { data: claimsData } = await supabase.auth.getClaims(
    undefined,
    jwks ? { keys: jwks.keys as never } : undefined,
  );
  const claims = claimsData?.claims;

  if (!claims?.sub) redirect("/login");

  const user: AppUser = {
    id: claims.sub,
    email: (claims.email as string | undefined) ?? null,
    user_metadata: (claims.user_metadata as Record<string, unknown> | undefined) ?? {},
  };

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
});
