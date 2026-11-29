import type { Backend } from './backend';
import { createDemoBackend } from './demoBackend';
import { createSupabaseBackend } from './supabaseBackend';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;
const demo = import.meta.env.VITE_DEMO_MODE === 'true';

/** null = not configured (no Supabase keys and not in demo mode). */
export const backend: Backend | null = demo
  ? createDemoBackend()
  : url && key
    ? createSupabaseBackend(url, key)
    : null;
