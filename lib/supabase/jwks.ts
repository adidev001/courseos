// Shared, short-lived JWKS cache so local JWT verification (auth.getClaims)
// doesn't fetch the project's signing keys on every request.
// Safe to use in both middleware (Edge) and Server Components (Node).

export interface JwkSet {
  keys: Record<string, unknown>[];
}

const TTL_MS = 10 * 60 * 1000;
let cached: { keys: JwkSet; fetchedAt: number } | null = null;
let inflight: Promise<JwkSet | null> | null = null;

async function fetchJwks(): Promise<JwkSet | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url) return null;
  try {
    const res = await fetch(`${url}/auth/v1/.well-known/jwks.json`);
    if (!res.ok) return null;
    const data = (await res.json()) as JwkSet;
    if (!data?.keys?.length) return null;
    return data;
  } catch {
    return null;
  }
}

export async function getJwks(): Promise<JwkSet | undefined> {
  const now = Date.now();
  if (cached && now - cached.fetchedAt < TTL_MS) return cached.keys;
  if (!inflight) {
    inflight = fetchJwks().finally(() => {
      inflight = null;
    });
  }
  const keys = await inflight;
  if (keys) {
    cached = { keys, fetchedAt: now };
    return keys;
  }
  // Fall back to the last good set if a refresh fails.
  return cached?.keys;
}
