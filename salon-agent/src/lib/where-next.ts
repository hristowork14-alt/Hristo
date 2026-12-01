'use client';
// After login (or when a logged-in person opens the start page): where do they belong?
import { supabaseBrowser } from './supabase-browser';

export type MeResponse =
  | { type: 'owner' | 'staff' | 'pending'; salon: { name: string } }
  | { type: 'client'; name: string; phone: string; salon: { name: string; slug: string; phone: string | null; ready: boolean } | null }
  | { type: 'none' };

export async function accessToken(): Promise<string | null> {
  const { data } = (await supabaseBrowser()?.auth.getSession()) ?? { data: { session: null } };
  return data.session?.access_token ?? null;
}

export async function fetchMe(token: string): Promise<MeResponse | null> {
  const res = await fetch('/api/me', { headers: { authorization: `Bearer ${token}` } }).catch(() => null);
  return res?.ok ? res.json() : null;
}

/** Owner → services table; staff/pending → dashboard; client → booking page. */
export function destination(me: MeResponse | null): string {
  if (!me) return '/';
  if (me.type === 'client') return '/book';
  if (me.type === 'owner') return '/dashboard?tab=services';
  if (me.type === 'staff' || me.type === 'pending') return '/dashboard';
  return '/dashboard'; // 'none': the dashboard offers to join a salon
}
