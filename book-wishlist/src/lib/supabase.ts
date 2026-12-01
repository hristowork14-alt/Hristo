import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

export const isConfigured = Boolean(url && key);

// Implicit flow: the magic link carries the session in the URL, so the link also works when the
// email app opens it in a different browser than the one that asked for it.
export const supabase: SupabaseClient | null = isConfigured
  ? createClient(url!, key!, { auth: { flowType: 'implicit', persistSession: true, detectSessionInUrl: true } })
  : null;

export function requireSupabase(): SupabaseClient {
  if (!supabase) throw new Error('Supabase is not configured');
  return supabase;
}
