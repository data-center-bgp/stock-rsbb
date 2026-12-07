import { createClient } from "@supabase/supabase-js";
import { DB_SCHEMA } from "./schema";

// Server-side only: the service role key bypasses every access rule. Import this from server
// actions and route handlers, never from a client component (the key has no NEXT_PUBLIC_ prefix,
// so a browser bundle would not get it anyway). Callers must check the signed-in user's role first.
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("SUPABASE_SERVICE_ROLE_KEY belum diatur di server.");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    db: { schema: DB_SCHEMA },
  });
}
