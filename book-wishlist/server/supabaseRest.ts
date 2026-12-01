// Server-side Supabase access over plain HTTP (no SDK), so it runs in Supabase Edge Functions.
// The service-role key bypasses RLS, so it is only used for two narrow things: checking a user's
// access token, and inserting a verified book for that user.

import type { WishlistBook } from '../shared/types';
import type { Auth, WishlistStore } from './handlers';

export interface SupabaseServerConfig {
  url: string;
  serviceKey: string;
  fetch?: typeof fetch;
}

export function createSupabaseServer({ url, serviceKey, fetch: doFetch = fetch }: SupabaseServerConfig): {
  auth: Auth;
  store: WishlistStore;
} {
  const base = url.replace(/\/$/, '');
  const serviceHeaders = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` };

  const auth: Auth = {
    async userIdFromToken(token) {
      const res = await doFetch(`${base}/auth/v1/user`, { headers: { apikey: serviceKey, Authorization: `Bearer ${token}` } });
      if (!res.ok) return null;
      const user = (await res.json()) as { id?: unknown };
      return typeof user.id === 'string' ? user.id : null;
    },
  };

  const store: WishlistStore = {
    async minPosition(userId) {
      const params = new URLSearchParams({ select: 'position', user_id: `eq.${userId}`, order: 'position.asc', limit: '1' });
      const res = await doFetch(`${base}/rest/v1/wishlist_books?${params}`, { headers: serviceHeaders });
      if (!res.ok) throw new Error(`minPosition HTTP ${res.status}: ${await res.text()}`);
      const rows = (await res.json()) as { position: number }[];
      return rows[0]?.position ?? null;
    },
    async insert(row) {
      const res = await doFetch(`${base}/rest/v1/wishlist_books`, {
        method: 'POST',
        headers: { ...serviceHeaders, 'Content-Type': 'application/json', Prefer: 'return=representation' },
        body: JSON.stringify(row),
      });
      if (res.status === 409) return null; // unique (user_id, buy_url)
      if (!res.ok) throw new Error(`insert HTTP ${res.status}: ${await res.text()}`);
      const rows = (await res.json()) as WishlistBook[];
      return rows[0] ?? null;
    },
  };

  return { auth, store };
}
