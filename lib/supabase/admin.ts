import { createClient } from "@supabase/supabase-js";

/**
 * Service-role client. Server-only — bypasses RLS. Used by the cron refresh
 * job and account deletion. Never import from client components.
 */
export function createAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: { autoRefreshToken: false, persistSession: false },
    },
  );
}
