// Cookie sessions for the Vercel deployment.
//
// The browser holds a random 256-bit token in an httpOnly cookie; the database stores only its
// SHA-256, so a database leak doesn't hand out working sessions.

import type { Auth } from './handlers';

export const SESSION_COOKIE = 'bw_session';
export const SESSION_DAYS = 30;

export interface SessionUser {
  id: string;
  email: string;
}

export interface SessionStore {
  createSession(userId: string, tokenHash: string, expiresAt: Date): Promise<void>;
  /** The user of a session that exists and hasn't expired, or null. */
  sessionUser(tokenHash: string): Promise<SessionUser | null>;
  deleteSession(tokenHash: string): Promise<void>;
}

function base64url(bytes: Uint8Array): string {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function newSessionToken(): string {
  return base64url(crypto.getRandomValues(new Uint8Array(32)));
}

export async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function readSessionToken(req: Request): string | null {
  const header = req.headers.get('cookie') ?? '';
  for (const part of header.split(';')) {
    const [name, ...rest] = part.trim().split('=');
    if (name === SESSION_COOKIE) {
      const value = rest.join('=');
      return /^[A-Za-z0-9_-]{20,100}$/.test(value) ? value : null;
    }
  }
  return null;
}

export function sessionCookie(token: string, maxAgeSeconds = SESSION_DAYS * 24 * 60 * 60): string {
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAgeSeconds}`;
}

export const clearSessionCookie = () => `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;

/** Starts a session for the user and returns the Set-Cookie value. */
export async function startSession(store: SessionStore, userId: string, now = Date.now()): Promise<string> {
  const token = newSessionToken();
  await store.createSession(userId, await hashToken(token), new Date(now + SESSION_DAYS * 24 * 60 * 60 * 1000));
  return sessionCookie(token);
}

export async function currentUser(store: SessionStore, req: Request): Promise<SessionUser | null> {
  const token = readSessionToken(req);
  if (!token) return null;
  return store.sessionUser(await hashToken(token));
}

/** Auth for the shared handlers (search, add-book): the user comes from the session cookie. */
export function cookieAuth(store: SessionStore): Auth {
  return { userIdFromRequest: async (req) => (await currentUser(store, req))?.id ?? null };
}
