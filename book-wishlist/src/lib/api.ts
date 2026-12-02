import type { SearchResponse, SignedBookResult, WishlistBook } from '@shared/types';
import { requireSupabase } from './supabase';

// The two server functions run as Supabase Edge Functions in the same project.
const FUNCTIONS_URL = `${(import.meta.env.VITE_SUPABASE_URL as string | undefined)?.replace(/\/$/, '')}/functions/v1`;
const PUBLISHABLE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

export class ApiError extends Error {
  constructor(
    public code: string,
    public status: number,
  ) {
    super(code);
  }
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { data } = await requireSupabase().auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new ApiError('unauthorized', 401);
  const headers: Record<string, string> = { Authorization: `Bearer ${token}`, apikey: PUBLISHABLE_KEY ?? '' };
  if (init.body) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${FUNCTIONS_URL}/${path}`, { ...init, headers });
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    // not JSON
  }
  if (!res.ok) {
    const code = (body as { error?: string } | null)?.error ?? (res.status === 404 ? 'not_configured' : 'server_error');
    throw new ApiError(code, res.status);
  }
  return body as T;
}

export function searchBooks(q: string, page = 0, signal?: AbortSignal): Promise<SearchResponse> {
  return call<SearchResponse>(`search?q=${encodeURIComponent(q)}&page=${page}`, { signal });
}

export function addBook(result: SignedBookResult): Promise<{ book: WishlistBook }> {
  return call<{ book: WishlistBook }>('add-book', { method: 'POST', body: JSON.stringify(result) });
}

/** Creates an already-confirmed email + password account (no sign-in needed yet, no email sent). */
export async function createAccount(email: string, password: string): Promise<void> {
  const res = await fetch(`${FUNCTIONS_URL}/sign-up`, {
    method: 'POST',
    headers: { apikey: PUBLISHABLE_KEY ?? '', 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (res.ok) return;
  const body = (await res.json().catch(() => null)) as { error?: string } | null;
  throw new ApiError(body?.error ?? 'server_error', res.status);
}
