import { describe, expect, it, vi } from 'vitest';
import { createAddBookHandler, createSearchHandler, type Auth, type WishlistStore } from '../server/handlers';
import type { ShopAdapter } from '../shared/shops/types';
import type { BookResult, SearchResponse, SignedBookResult, WishlistBook } from '../shared/types';

const SECRET = 'test-secret-0123456789';
const book: BookResult = {
  shop: 'ozone',
  url: 'https://www.ozone.bg/product/dyun/',
  title: 'Дюн',
  author: 'Франк Хърбърт',
  coverUrl: 'https://cdn.ozone.bg/media/a.jpg',
  priceCents: 1725,
  currency: 'EUR',
};
// Test auth: a request is signed in as user-1 when it carries `Authorization: Bearer good`.
const auth: Auth = { userIdFromRequest: async (req) => (req.headers.get('authorization') === 'Bearer good' ? 'user-1' : null) };
const get = (q: string, token = 'good', page?: string) =>
  new Request(`https://x.test/functions/v1/search?q=${encodeURIComponent(q)}${page === undefined ? '' : `&page=${page}`}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

function adapter(results: BookResult[] = [book], hasMore = false): ShopAdapter & { calls: number; pages: number[] } {
  const a = {
    id: 'ozone' as const,
    calls: 0,
    pages: [] as number[],
    async search(_q: string, _signal: AbortSignal, page = 0) {
      a.calls++;
      a.pages.push(page);
      return { results, hasMore };
    },
  };
  return a;
}

describe('search handler', () => {
  it('requires a valid token and a sensible query', async () => {
    const handler = createSearchHandler({ auth, adapters: [adapter()], signingSecret: SECRET, maxSearchesPerHour: 5 });
    expect((await handler(get('дюн', 'bad'))).status).toBe(401);
    expect((await handler(new Request('https://x.test/?q=ab', { method: 'GET' }))).status).toBe(401);
    expect((await handler(get('a'))).status).toBe(400);
    expect((await handler(get('x'.repeat(101)))).status).toBe(400);
  });

  it('returns signed results and serves repeats from the cache', async () => {
    const shop = adapter();
    const handler = createSearchHandler({ auth, adapters: [shop], signingSecret: SECRET, maxSearchesPerHour: 5 });
    const res = await handler(get('Дюн'));
    expect(res.status).toBe(200);
    const body = (await res.json()) as SearchResponse;
    expect(body.failedShops).toEqual([]);
    expect(body.results[0]).toMatchObject({ ...book, sig: expect.any(String), exp: expect.any(Number) });
    await handler(get('  дюн '));
    expect(shop.calls).toBe(1);
  });

  it('passes the page through, caches each page separately, and returns hasMore', async () => {
    const shop = adapter([book], true);
    const handler = createSearchHandler({ auth, adapters: [shop], signingSecret: SECRET, maxSearchesPerHour: 5 });
    const first = (await (await handler(get('harry potter'))).json()) as SearchResponse;
    expect(first.hasMore).toBe(true);
    const second = (await (await handler(get('harry potter', 'good', '1'))).json()) as SearchResponse;
    expect(second.results).toHaveLength(1);
    await handler(get('harry potter', 'good', '1'));
    expect(shop.pages).toEqual([0, 1]);
  });

  it('rejects bad page numbers and stops offering more after page 9', async () => {
    const handler = createSearchHandler({ auth, adapters: [adapter([book], true)], signingSecret: SECRET, maxSearchesPerHour: 5 });
    expect((await handler(get('дюн', 'good', '-1'))).status).toBe(400);
    expect((await handler(get('дюн', 'good', '10'))).status).toBe(400);
    expect((await handler(get('дюн', 'good', 'x'))).status).toBe(400);
    const last = (await (await handler(get('дюн', 'good', '9'))).json()) as SearchResponse;
    expect(last.hasMore).toBe(false);
  });

  it('does not count "Show more" pages toward the hourly limit', async () => {
    const handler = createSearchHandler({ auth, adapters: [adapter([book], true)], signingSecret: SECRET, maxSearchesPerHour: 1 });
    expect((await handler(get('one'))).status).toBe(200);
    for (const p of ['1', '2', '3']) expect((await handler(get('one', 'good', p))).status).toBe(200);
    expect((await handler(get('two'))).status).toBe(429);
  });

  it('limits fresh searches per user per hour', async () => {
    const handler = createSearchHandler({ auth, adapters: [adapter()], signingSecret: SECRET, maxSearchesPerHour: 2 });
    expect((await handler(get('one'))).status).toBe(200);
    expect((await handler(get('two'))).status).toBe(200);
    expect((await handler(get('three'))).status).toBe(429);
    expect((await handler(get('one'))).status).toBe(200); // cached, doesn't count
  });

  it('reports a failing shop and does not cache the failure', async () => {
    const failing = {
      id: 'ozone' as const,
      search: vi.fn(async () => {
        throw new Error('down');
      }),
    };
    const handler = createSearchHandler({ auth, adapters: [failing], signingSecret: SECRET, maxSearchesPerHour: 5 });
    const body = (await (await handler(get('дюн'))).json()) as SearchResponse;
    expect(body).toEqual({ results: [], failedShops: ['ozone'], hasMore: false });
    await handler(get('дюн'));
    expect(failing.search).toHaveBeenCalledTimes(2);
  });
});

function memoryStore(): WishlistStore & { rows: WishlistBook[] } {
  const rows: WishlistBook[] = [];
  return {
    rows,
    async minPosition(userId) {
      const mine = rows.filter((r) => r.user_id === userId).map((r) => r.position);
      return mine.length ? Math.min(...mine) : null;
    },
    async insert(row) {
      if (rows.some((r) => r.user_id === row.user_id && r.buy_url === row.buy_url)) return null;
      const full: WishlistBook = { ...row, id: `id-${rows.length}`, bought_at: null, created_at: new Date().toISOString() };
      rows.push(full);
      return full;
    },
  };
}

async function signedFromSearch(results: BookResult[] = [book]): Promise<SignedBookResult[]> {
  const handler = createSearchHandler({ auth, adapters: [adapter(results)], signingSecret: SECRET, maxSearchesPerHour: 5 });
  return ((await (await handler(get('дюн'))).json()) as SearchResponse).results;
}

const post = (body: unknown, token = 'good') =>
  new Request('https://x.test/.netlify/functions/add-book', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

describe('add-book handler', () => {
  it('saves a signed search result, newest on top, and refuses duplicates', async () => {
    const store = memoryStore();
    const handler = createAddBookHandler({ auth, store, signingSecret: SECRET });
    const second = { ...book, url: 'https://www.ozone.bg/product/dyun-2/', title: 'Дюн 2' };
    const [a, b] = await signedFromSearch([book, second]);

    const first = await handler(post(a));
    expect(first.status).toBe(201);
    expect(((await first.json()) as { book: WishlistBook }).book).toMatchObject({
      user_id: 'user-1',
      buy_url: book.url,
      title: 'Дюн',
      cover_url: book.coverUrl,
      price_cents: 1725,
      position: 0,
    });
    expect((await handler(post(b))).status).toBe(201);
    expect(store.rows[1]?.position).toBe(-1);
    expect((await handler(post(a))).status).toBe(409);
  });

  it('refuses anything that is not an untouched search result', async () => {
    const store = memoryStore();
    const handler = createAddBookHandler({ auth, store, signingSecret: SECRET });
    const [signed] = await signedFromSearch();

    const tampered = await handler(post({ ...signed, title: 'My own note' }));
    expect(tampered.status).toBe(400);
    expect(await tampered.json()).toEqual({ error: 'not_a_search_result' });
    expect((await handler(post({ title: 'free text' }))).status).toBe(400);
    expect((await handler(post('not json'))).status).toBe(400);
    expect((await handler(post(signed, 'bad'))).status).toBe(401);
    expect(store.rows).toHaveLength(0);
  });

  it('refuses expired results', async () => {
    const [signed] = await signedFromSearch();
    const later = Date.now() + 2 * 60 * 60 * 1000;
    const handler = createAddBookHandler({ auth, store: memoryStore(), signingSecret: SECRET, now: () => later });
    expect(await (await handler(post(signed))).json()).toEqual({ error: 'result_expired' });
  });
});
