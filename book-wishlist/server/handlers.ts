// Search and add-book handlers, written against small interfaces so tests can run them without a
// database or the internet. Wired up for Vercel + Neon in server/vercel.ts.

import * as z from 'zod/mini';
import { signBook, verifyBook } from '../shared/signing';
import { searchShops } from '../shared/shops';
import type { ShopAdapter } from '../shared/shops/types';
import { SHOPS, type BookResult, type SearchResponse, type WishlistBook } from '../shared/types';

export const SEARCH_TIMEOUT_MS = 6_000;
const CACHE_TTL_MS = 10 * 60 * 1000;
const RATE_WINDOW_MS = 60 * 60 * 1000;

export interface Auth {
  /** Returns the signed-in user's id for this request (from the session cookie), or null. */
  userIdFromRequest(req: Request): Promise<string | null>;
}

export interface WishlistStore {
  /** Lowest position among the user's books (new books go on top), or null if the list is empty. */
  minPosition(userId: string): Promise<number | null>;
  /** Inserts the book. Returns null if the user already has this buy link. */
  insert(row: Omit<WishlistBook, 'id' | 'created_at' | 'bought_at'>): Promise<WishlistBook | null>;
}

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

const error = (code: string, status: number) => json({ error: code }, status);

const requireUser = (req: Request, auth: Auth) => auth.userIdFromRequest(req);

export interface SearchDeps {
  auth: Auth;
  adapters: ShopAdapter[];
  signingSecret: string;
  maxSearchesPerHour: number;
  now?: () => number;
}

export function createSearchHandler(deps: SearchDeps) {
  const now = deps.now ?? Date.now;
  // Both live in the memory of one function instance: good enough to stop accidental floods,
  // and identical searches within 10 minutes don't hit the shop again.
  const cache = new Map<string, { at: number; results: BookResult[]; hasMore: boolean }>();
  const usage = new Map<string, number[]>();

  return async (req: Request): Promise<Response> => {
    if (req.method !== 'GET') return error('method_not_allowed', 405);
    const userId = await requireUser(req, deps.auth);
    if (!userId) return error('unauthorized', 401);

    const params = new URL(req.url).searchParams;
    const q = (params.get('q') ?? '').replace(/\s+/g, ' ').trim();
    if (q.length < 2 || q.length > 100) return error('invalid_query', 400);
    const pageParam = params.get('page') ?? '0';
    if (!/^\d$/.test(pageParam)) return error('invalid_page', 400);
    const page = Number(pageParam); // 0–9: up to 300 results per search
    const key = `${page}:${q.toLocaleLowerCase('bg')}`;

    let results: BookResult[];
    let hasMore: boolean;
    let failedShops: SearchResponse['failedShops'] = [];
    const hit = cache.get(key);
    if (hit && now() - hit.at < CACHE_TTL_MS) {
      results = hit.results;
      hasMore = hit.hasMore;
    } else {
      // Only new searches count toward the hourly limit; "Show more" pages don't.
      if (page === 0) {
        const recent = (usage.get(userId) ?? []).filter((t) => now() - t < RATE_WINDOW_MS);
        if (recent.length >= deps.maxSearchesPerHour) return error('rate_limited', 429);
        recent.push(now());
        usage.set(userId, recent);
      }

      const found = await searchShops(deps.adapters, q, SEARCH_TIMEOUT_MS, page);
      results = found.results;
      hasMore = found.hasMore && page < 9;
      failedShops = found.failedShops;
      if (failedShops.length === 0) cache.set(key, { at: now(), results, hasMore });
      if (cache.size > 500) cache.delete(cache.keys().next().value!);
    }

    const nowSeconds = Math.floor(now() / 1000);
    const signed = await Promise.all(results.map((book) => signBook(book, deps.signingSecret, nowSeconds)));
    const body: SearchResponse = { results: signed, failedShops, hasMore };
    return json(body);
  };
}

const signedBookSchema = z.object({
  shop: z.enum(SHOPS),
  url: z.url().check(z.maxLength(1000)),
  title: z.string().check(z.minLength(1), z.maxLength(300)),
  author: z.nullable(z.string().check(z.maxLength(200))),
  coverUrl: z.nullable(z.url().check(z.maxLength(1000))),
  priceCents: z.nullable(z.int().check(z.nonnegative())),
  currency: z.nullable(z.string().check(z.length(3))),
  exp: z.int(),
  sig: z.string().check(z.minLength(10), z.maxLength(200)),
});

export interface AddBookDeps {
  auth: Auth;
  store: WishlistStore;
  signingSecret: string;
  now?: () => number;
}

export function createAddBookHandler(deps: AddBookDeps) {
  const now = deps.now ?? Date.now;
  return async (req: Request): Promise<Response> => {
    if (req.method !== 'POST') return error('method_not_allowed', 405);
    const userId = await requireUser(req, deps.auth);
    if (!userId) return error('unauthorized', 401);

    let payload: unknown;
    try {
      payload = await req.json();
    } catch {
      return error('invalid_body', 400);
    }
    const parsed = signedBookSchema.safeParse(payload);
    if (!parsed.success) return error('invalid_body', 400);

    // Only a result that our own search signed, unchanged, can be saved.
    const verified = await verifyBook(parsed.data, deps.signingSecret, Math.floor(now() / 1000));
    if (!verified.ok) return error(verified.reason === 'expired' ? 'result_expired' : 'not_a_search_result', 400);
    const book = verified.book;

    const min = await deps.store.minPosition(userId);
    const row = await deps.store.insert({
      user_id: userId,
      shop: book.shop,
      buy_url: book.url,
      title: book.title,
      author: book.author,
      cover_url: book.coverUrl,
      price_cents: book.priceCents,
      currency: book.currency,
      position: min == null ? 0 : min - 1,
    });
    if (!row) return error('already_in_wishlist', 409);
    return json({ book: row }, 201);
  };
}

// Password length limits for sign-up (bcrypt only uses the first 72 bytes).
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 72;
