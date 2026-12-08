import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { env } from "@/lib/env";

let cached: ReturnType<typeof createClient<Database>> | null = null;

/**
 * Service-role client. Bypasses row-level security, so only use it in
 * trusted server code (webhooks, downloads, admin actions after a role check).
 */
export function createAdminClient() {
  if (!env.supabaseServiceKey) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY is missing from .env.local.");
  }
  if (!cached) {
    cached = createClient<Database>(env.supabaseUrl, env.supabaseServiceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return cached;
}

/** Anonymous client without cookies — for public catalog reads. */
let anon: ReturnType<typeof createClient<Database>> | null = null;
export function createPublicClient() {
  if (!anon) {
    anon = createClient<Database>(env.supabaseUrl, env.supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return anon;
}
