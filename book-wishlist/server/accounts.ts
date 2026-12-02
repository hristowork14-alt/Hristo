// Account and wishlist handlers for the Vercel + Neon deployment.
// Every books query is scoped to the signed-in user here (Neon has no row-level security in this
// setup: only these functions can reach the database).

import * as z from 'zod/mini';
import type { WishlistBook } from '../shared/types';
import { json, PASSWORD_MAX, PASSWORD_MIN, type WishlistStore } from './handlers';
import { clearSessionCookie, currentUser, hashToken, readSessionToken, startSession, type SessionStore } from './session';

const error = (code: string, status: number) => json({ error: code }, status);
const withCookie = (res: Response, cookie: string) => {
  res.headers.append('Set-Cookie', cookie);
  return res;
};

export interface PasswordHasher {
  hash(password: string): Promise<string>;
  verify(password: string, hash: string): Promise<boolean>;
}

export interface AccountStore extends SessionStore {
  /** Creates a user. Returns its id, or null if the email is already registered. */
  createUser(email: string, passwordHash: string): Promise<string | null>;
  findUser(email: string): Promise<{ id: string; passwordHash: string } | null>;
}

export interface BookStore extends WishlistStore {
  list(userId: string): Promise<WishlistBook[]>;
  /** Updates the user's own book. Returns null if the user has no book with that id. */
  update(userId: string, id: string, patch: { position?: number; bought_at?: string | null }): Promise<WishlistBook | null>;
  remove(userId: string, id: string): Promise<boolean>;
}

/** Simple per-instance counter of recent events per key. */
function limiter(max: number, windowMs: number, now: () => number) {
  const hits = new Map<string, number[]>();
  return {
    blocked(key: string) {
      const recent = (hits.get(key) ?? []).filter((t) => now() - t < windowMs);
      hits.set(key, recent);
      return recent.length >= max;
    },
    add(key: string) {
      hits.set(key, [...(hits.get(key) ?? []), now()]);
      if (hits.size > 5000) hits.delete(hits.keys().next().value!);
    },
  };
}

const clientIp = (req: Request) => (req.headers.get('x-forwarded-for') ?? '').split(',')[0]!.trim() || 'unknown';

/** Mutating requests must be JSON: plain cross-site forms can't send that without CORS approval. */
const isJson = (req: Request) => (req.headers.get('content-type') ?? '').toLowerCase().startsWith('application/json');

async function readCredentials(req: Request): Promise<{ email: string; password: string } | Response> {
  if (!isJson(req)) return error('invalid_body', 415);
  let body: { email?: unknown; password?: unknown };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return error('invalid_body', 400);
  }
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body?.password === 'string' ? body.password : '';
  if (email.length > 254 || !z.email().safeParse(email).success) return error('invalid_email', 400);
  return { email, password };
}

export interface AccountDeps {
  accounts: AccountStore;
  hasher: PasswordHasher;
  now?: () => number;
}

export function createAccountHandlers(deps: AccountDeps) {
  const now = deps.now ?? Date.now;
  const signUps = limiter(10, 60 * 60 * 1000, now);
  const failedLogins = limiter(10, 15 * 60 * 1000, now);
  // Compared against when the email is unknown, so a wrong email takes as long as a wrong password.
  let dummyHash: Promise<string> | null = null;

  return {
    async signUp(req: Request): Promise<Response> {
      if (req.method !== 'POST') return error('method_not_allowed', 405);
      const creds = await readCredentials(req);
      if (creds instanceof Response) return creds;
      if (creds.password.length < PASSWORD_MIN || creds.password.length > PASSWORD_MAX) return error('invalid_password', 400);
      const ip = clientIp(req);
      if (signUps.blocked(ip)) return error('rate_limited', 429);
      signUps.add(ip);
      const userId = await deps.accounts.createUser(creds.email, await deps.hasher.hash(creds.password));
      if (!userId) return error('email_taken', 409);
      return withCookie(json({ user: { id: userId, email: creds.email } }, 201), await startSession(deps.accounts, userId, now()));
    },

    async logIn(req: Request): Promise<Response> {
      if (req.method !== 'POST') return error('method_not_allowed', 405);
      const creds = await readCredentials(req);
      if (creds instanceof Response) return creds.status === 400 ? error('wrong_credentials', 401) : creds;
      const key = `${clientIp(req)}|${creds.email}`;
      if (failedLogins.blocked(key)) return error('rate_limited', 429);
      const user = await deps.accounts.findUser(creds.email);
      dummyHash ??= deps.hasher.hash('not-a-real-password');
      const ok = user
        ? await deps.hasher.verify(creds.password, user.passwordHash)
        : (await deps.hasher.verify(creds.password, await dummyHash), false);
      if (!user || !ok) {
        failedLogins.add(key);
        return error('wrong_credentials', 401);
      }
      return withCookie(json({ user: { id: user.id, email: creds.email } }), await startSession(deps.accounts, user.id, now()));
    },

    async logOut(req: Request): Promise<Response> {
      if (req.method !== 'POST') return error('method_not_allowed', 405);
      const token = readSessionToken(req);
      if (token) await deps.accounts.deleteSession(await hashToken(token));
      return withCookie(json({ ok: true }), clearSessionCookie());
    },

    async me(req: Request): Promise<Response> {
      if (req.method !== 'GET') return error('method_not_allowed', 405);
      const user = await currentUser(deps.accounts, req);
      return user ? json({ user }) : error('unauthorized', 401);
    },
  };
}

const isoDate = (v: unknown): v is string => typeof v === 'string' && v.length <= 40 && !Number.isNaN(Date.parse(v));

export interface BookDeps {
  sessions: SessionStore;
  books: BookStore;
}

export function createBookHandlers(deps: BookDeps) {
  const user = async (req: Request) => (await currentUser(deps.sessions, req))?.id ?? null;
  const idFromUrl = (req: Request) => {
    const id = new URL(req.url).pathname.split('/').filter(Boolean).pop() ?? '';
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) ? id : null;
  };

  return {
    async list(req: Request): Promise<Response> {
      const userId = await user(req);
      if (!userId) return error('unauthorized', 401);
      return json({ books: await deps.books.list(userId) });
    },

    /** PATCH /api/books/:id with { position?, bought_at? } — nothing else can be changed. */
    async update(req: Request): Promise<Response> {
      const userId = await user(req);
      if (!userId) return error('unauthorized', 401);
      const id = idFromUrl(req);
      if (!id) return error('not_found', 404);
      if (!isJson(req)) return error('invalid_body', 415);
      let body: Record<string, unknown>;
      try {
        body = (await req.json()) as Record<string, unknown>;
      } catch {
        return error('invalid_body', 400);
      }
      const patch: { position?: number; bought_at?: string | null } = {};
      if ('position' in body) {
        if (typeof body.position !== 'number' || !Number.isFinite(body.position)) return error('invalid_body', 400);
        patch.position = body.position;
      }
      if ('bought_at' in body) {
        if (body.bought_at !== null && !isoDate(body.bought_at)) return error('invalid_body', 400);
        patch.bought_at = body.bought_at as string | null;
      }
      if (Object.keys(patch).length === 0 || Object.keys(body).some((k) => k !== 'position' && k !== 'bought_at')) {
        return error('invalid_body', 400);
      }
      const book = await deps.books.update(userId, id, patch);
      return book ? json({ book }) : error('not_found', 404);
    },

    async remove(req: Request): Promise<Response> {
      const userId = await user(req);
      if (!userId) return error('unauthorized', 401);
      const id = idFromUrl(req);
      if (!id) return error('not_found', 404);
      return (await deps.books.remove(userId, id)) ? new Response(null, { status: 204 }) : error('not_found', 404);
    },
  };
}
