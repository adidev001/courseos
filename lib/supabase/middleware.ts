import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getJwks } from "@/lib/supabase/jwks";

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // getClaims verifies the JWT locally (JWKS cached) instead of hitting the
  // Auth server on every navigation.
  const jwks = await getJwks();
  const { data: claimsData } = await supabase.auth.getClaims(
    undefined,
    jwks ? { keys: jwks.keys as never } : undefined,
  );
  const signedIn = !!claimsData?.claims?.sub;

  const path = request.nextUrl.pathname;
  const isPublic =
    path === "/login" ||
    path === "/demo" ||
    path === "/manifest.webmanifest" ||
    path.startsWith("/privacy") ||
    path.startsWith("/terms") ||
    path.startsWith("/auth");

  if (!signedIn && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }

  if (signedIn && path === "/login") {
    const url = request.nextUrl.clone();
    url.pathname = "/today";
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}
