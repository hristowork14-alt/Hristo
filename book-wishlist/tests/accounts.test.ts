import { describe, expect, it } from 'vitest';
import { createAccountHandlers, createBookHandlers, type AccountStore, type BookStore, type PasswordHasher } from '../server/accounts';
import { hashToken, readSessionToken, SESSION_COOKIE, sessionCookie } from '../server/session';
import type { WishlistBook } from '../shared/types';

// In-memory stand-ins for Neon, with the same scoping rules as server/neonStore.ts.
function memory(): AccountStore & BookStore & { sessions: Map<string, { userId: string; expires: number }> } {
  const users = new Map<string, { id: string; email: string; passwordHash: string }>();
  const sessions = new Map<string, { userId: string; expires: number }>();
  const books: WishlistBook[] = [];
  let n = 0;
  return {
    sessions,
    async createUser(email, passwordHash) {
      if ([...users.values()].some((u) => u.email === email)) return null;
      const id = `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;
      users.set(id, { id, email, passwordHash });
      return id;
    },
    async findUser(email) {
      const u = [...users.values()].find((x) => x.email === email);
      return u ? { id: u.id, passwordHash: u.passwordHash } : null;
    },
    async createSession(userId, tokenHash, expiresAt) {
      sessions.set(tokenHash, { userId, expires: expiresAt.getTime() });
    },
    async sessionUser(tokenHash) {
      const s = sessions.get(tokenHash);
      if (!s || s.expires < Date.now()) return null;
      const u = users.get(s.userId)!;
      return { id: u.id, email: u.email };
    },
    async deleteSession(tokenHash) {
      sessions.delete(tokenHash);
    },
    async list(userId) {
      return books.filter((b) => b.user_id === userId);
    },
    async minPosition() {
      return null;
    },
    async insert(row) {
      const book = {
        ...row,
        id: `10000000-0000-4000-8000-${String(++n).padStart(12, '0')}`,
        bought_at: null,
        created_at: new Date().toISOString(),
      };
      books.push(book);
      return book;
    },
    async update(userId, id, patch) {
      const b = books.find((x) => x.id === id && x.user_id === userId);
      if (!b) return null;
      Object.assign(b, patch);
      return b;
    },
    async remove(userId, id) {
      const i = books.findIndex((x) => x.id === id && x.user_id === userId);
      if (i < 0) return false;
      books.splice(i, 1);
      return true;
    },
  };
}

// Reversible "hash" keeps tests fast; production uses bcrypt (server/vercel.ts).
const hasher: PasswordHasher = { hash: async (p) => `h:${p}`, verify: async (p, h) => h === `h:${p}` };

const post = (path: string, body: unknown, cookie?: string, ip = '1.1.1.1') =>
  new Request(`https://app.test${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': ip, ...(cookie ? { cookie } : {}) },
    body: JSON.stringify(body),
  });
const get = (path: string, cookie?: string) => new Request(`https://app.test${path}`, { headers: cookie ? { cookie } : {} });
const cookieOf = (res: Response) => (res.headers.get('set-cookie') ?? '').split(';')[0]!;

function setup() {
  const store = memory();
  return {
    store,
    accounts: createAccountHandlers({ accounts: store, hasher }),
    books: createBookHandlers({ sessions: store, books: store }),
  };
}

describe('session cookie', () => {
  it('is httpOnly, Secure, SameSite=Lax and stores only a hash server-side', async () => {
    const { store, accounts } = setup();
    const res = await accounts.signUp(post('/api/auth/signup', { email: 'A@Example.com', password: 'password1' }));
    expect(res.status).toBe(201);
    const header = res.headers.get('set-cookie')!;
    expect(header).toMatch(new RegExp(`^${SESSION_COOKIE}=[A-Za-z0-9_-]{43};`));
    expect(header).toContain('HttpOnly');
    expect(header).toContain('Secure');
    expect(header).toContain('SameSite=Lax');
    const token = readSessionToken(get('/', cookieOf(res)))!;
    expect(store.sessions.has(token)).toBe(false);
    expect(store.sessions.has(await hashToken(token))).toBe(true);
  });

  it('ignores malformed cookies', () => {
    expect(readSessionToken(get('/', `${SESSION_COOKIE}=bad value`))).toBeNull();
    expect(readSessionToken(get('/', 'other=1'))).toBeNull();
    expect(readSessionToken(get('/', sessionCookie('a'.repeat(43)).split(';')[0]))).toBe('a'.repeat(43));
  });
});

describe('accounts', () => {
  it('signs up (email normalized), rejects duplicates and bad input', async () => {
    const { accounts } = setup();
    const res = await accounts.signUp(post('/api/auth/signup', { email: ' A@Example.com ', password: 'password1' }));
    expect(await res.json()).toMatchObject({ user: { email: 'a@example.com' } });
    expect((await accounts.signUp(post('/api/auth/signup', { email: 'a@example.com', password: 'password1' }))).status).toBe(409);
    expect((await accounts.signUp(post('/api/auth/signup', { email: 'nope', password: 'password1' }))).status).toBe(400);
    expect((await accounts.signUp(post('/api/auth/signup', { email: 'b@example.com', password: 'short' }))).status).toBe(400);
  });

  it('requires JSON for sign-up and login', async () => {
    const { accounts } = setup();
    const form = new Request('https://app.test/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: 'email=a@example.com&password=password1',
    });
    expect((await accounts.logIn(form)).status).toBe(415);
  });

  it('logs in, tells me who I am, and logs out', async () => {
    const { accounts } = setup();
    await accounts.signUp(post('/api/auth/signup', { email: 'a@example.com', password: 'password1' }));
    expect((await accounts.logIn(post('/api/auth/login', { email: 'a@example.com', password: 'wrong-one' }))).status).toBe(401);
    expect((await accounts.logIn(post('/api/auth/login', { email: 'nobody@example.com', password: 'password1' }))).status).toBe(401);
    const res = await accounts.logIn(post('/api/auth/login', { email: 'A@EXAMPLE.COM', password: 'password1' }));
    expect(res.status).toBe(200);
    const cookie = cookieOf(res);
    expect(await (await accounts.me(get('/api/auth/me', cookie))).json()).toMatchObject({ user: { email: 'a@example.com' } });
    const out = await accounts.logOut(post('/api/auth/logout', {}, cookie));
    expect(out.headers.get('set-cookie')).toContain('Max-Age=0');
    expect((await accounts.me(get('/api/auth/me', cookie))).status).toBe(401);
  });

  it('rejects expired sessions', async () => {
    const { store, accounts } = setup();
    const cookie = cookieOf(await accounts.signUp(post('/api/auth/signup', { email: 'a@example.com', password: 'password1' })));
    for (const s of store.sessions.values()) s.expires = Date.now() - 1;
    expect((await accounts.me(get('/api/auth/me', cookie))).status).toBe(401);
  });

  it('slows down password guessing per email + IP', async () => {
    const { accounts } = setup();
    await accounts.signUp(post('/api/auth/signup', { email: 'a@example.com', password: 'password1' }));
    for (let i = 0; i < 10; i++) await accounts.logIn(post('/api/auth/login', { email: 'a@example.com', password: `guess-${i}xx` }));
    expect((await accounts.logIn(post('/api/auth/login', { email: 'a@example.com', password: 'password1' }))).status).toBe(429);
    expect(
      (await accounts.logIn(post('/api/auth/login', { email: 'a@example.com', password: 'password1' }, undefined, '2.2.2.2'))).status,
    ).toBe(200);
  });

  it('limits sign-ups per IP', async () => {
    const { accounts } = setup();
    for (let i = 0; i < 10; i++) await accounts.signUp(post('/api/auth/signup', { email: `u${i}@example.com`, password: 'password1' }));
    expect((await accounts.signUp(post('/api/auth/signup', { email: 'u10@example.com', password: 'password1' }))).status).toBe(429);
  });
});

describe('books', () => {
  async function twoUsers() {
    const ctx = setup();
    const a = cookieOf(await ctx.accounts.signUp(post('/api/auth/signup', { email: 'a@example.com', password: 'password1' })));
    const b = cookieOf(
      await ctx.accounts.signUp(post('/api/auth/signup', { email: 'b@example.com', password: 'password1' }, undefined, '3.3.3.3')),
    );
    const userA = ((await (await ctx.accounts.me(get('/api/auth/me', a))).json()) as { user: { id: string } }).user.id;
    const book = await ctx.store.insert({
      user_id: userA,
      shop: 'ozone',
      buy_url: 'https://www.ozone.bg/product/deep-work/',
      title: 'Deep Work',
      author: null,
      cover_url: null,
      price_cents: 2050,
      currency: 'EUR',
      position: 0,
    });
    return { ...ctx, a, b, book: book! };
  }
  const patch = (id: string, body: unknown, cookie: string) =>
    new Request(`https://app.test/api/books/${id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify(body),
    });
  const del = (id: string, cookie: string) => new Request(`https://app.test/api/books/${id}`, { method: 'DELETE', headers: { cookie } });

  it('lists only my books and requires a session', async () => {
    const { books, a, b } = await twoUsers();
    expect(((await (await books.list(get('/api/books', a))).json()) as { books: unknown[] }).books).toHaveLength(1);
    expect(((await (await books.list(get('/api/books', b))).json()) as { books: unknown[] }).books).toHaveLength(0);
    expect((await books.list(get('/api/books'))).status).toBe(401);
  });

  it('lets me change only position and bought_at of my own book', async () => {
    const { books, a, book } = await twoUsers();
    const res = await books.update(patch(book.id, { position: -2, bought_at: '2026-12-02T10:00:00.000Z' }, a));
    expect(await res.json()).toMatchObject({ book: { position: -2, bought_at: '2026-12-02T10:00:00.000Z' } });
    expect((await books.update(patch(book.id, { bought_at: null }, a))).status).toBe(200);
    expect((await books.update(patch(book.id, { title: 'Changed' }, a))).status).toBe(400);
    expect((await books.update(patch(book.id, { position: 'x' }, a))).status).toBe(400);
    expect((await books.update(patch(book.id, { bought_at: 'yesterday-ish' }, a))).status).toBe(400);
    expect((await books.update(patch(book.id, {}, a))).status).toBe(400);
  });

  it("doesn't let another user change or delete my book", async () => {
    const { books, a, b, book } = await twoUsers();
    expect((await books.update(patch(book.id, { position: 9 }, b))).status).toBe(404);
    expect((await books.remove(del(book.id, b))).status).toBe(404);
    expect((await books.remove(del('not-a-uuid', a))).status).toBe(404);
    expect((await books.remove(del(book.id, a))).status).toBe(204);
  });
});
