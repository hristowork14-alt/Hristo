import type { SearchResponse, SignedBookResult, WishlistBook } from '@shared/types';

// Everything goes to this app's own /api routes (Vercel Functions). The session is an httpOnly
// cookie set by the server, so the browser code never sees a token.

export class ApiError extends Error {
  constructor(
    public code: string,
    public status: number,
  ) {
    super(code);
  }
}

export interface User {
  id: string;
  email: string;
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (init.body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`/api/${path}`, { ...init, headers, credentials: 'same-origin' });
  if (res.status === 204) return undefined as T;
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    // not JSON (e.g. the API isn't deployed)
  }
  if (!res.ok) {
    const code = (body as { error?: string } | null)?.error ?? (res.status === 404 ? 'not_configured' : 'server_error');
    throw new ApiError(code, res.status);
  }
  return body as T;
}

// ── account ──
export const getMe = () => call<{ user: User }>('auth/me').then((r) => r.user);
export const signUp = (email: string, password: string) =>
  call<{ user: User }>('auth/signup', { method: 'POST', body: JSON.stringify({ email, password }) }).then((r) => r.user);
export const logIn = (email: string, password: string) =>
  call<{ user: User }>('auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }).then((r) => r.user);
export const logOut = () => call<{ ok: true }>('auth/logout', { method: 'POST', body: '{}' });

// ── search & wishlist ──
export function searchBooks(q: string, page = 0, signal?: AbortSignal): Promise<SearchResponse> {
  return call<SearchResponse>(`search?q=${encodeURIComponent(q)}&page=${page}`, { signal });
}

export const listBooks = () => call<{ books: WishlistBook[] }>('books').then((r) => r.books);

export function addBook(result: SignedBookResult): Promise<{ book: WishlistBook }> {
  return call<{ book: WishlistBook }>('books', { method: 'POST', body: JSON.stringify(result) });
}

export const updateBook = (id: string, patch: Partial<Pick<WishlistBook, 'position' | 'bought_at'>>) =>
  call<{ book: WishlistBook }>(`books/${id}`, { method: 'PATCH', body: JSON.stringify(patch) });

export const deleteBook = (id: string) => call<void>(`books/${id}`, { method: 'DELETE' });
