// HMAC signing of search results.
//
// The browser may only add a book to the wishlist by sending back a result that the search
// function produced. The signature covers every stored field, so a client cannot invent a book,
// change its title or swap the buy link. Uses Web Crypto (available in Node 22 and browsers).

import type { BookResult, SignedBookResult } from './types';

export const SIGNATURE_TTL_SECONDS = 60 * 60;

const encoder = new TextEncoder();

function canonical(book: BookResult, exp: number): string {
  return JSON.stringify([book.shop, book.url, book.title, book.author, book.coverUrl, book.priceCents, book.currency, exp]);
}

async function hmac(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(message));
  let binary = '';
  for (const byte of new Uint8Array(sig)) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function signBook(book: BookResult, secret: string, nowSeconds = Math.floor(Date.now() / 1000)): Promise<SignedBookResult> {
  const exp = nowSeconds + SIGNATURE_TTL_SECONDS;
  const plain: BookResult = {
    shop: book.shop,
    url: book.url,
    title: book.title,
    author: book.author,
    coverUrl: book.coverUrl,
    priceCents: book.priceCents,
    currency: book.currency,
  };
  return { ...plain, exp, sig: await hmac(secret, canonical(plain, exp)) };
}

export type VerifyResult = { ok: true; book: BookResult } | { ok: false; reason: 'expired' | 'bad_signature' };

export async function verifyBook(
  signed: SignedBookResult,
  secret: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): Promise<VerifyResult> {
  const book: BookResult = {
    shop: signed.shop,
    url: signed.url,
    title: signed.title,
    author: signed.author,
    coverUrl: signed.coverUrl,
    priceCents: signed.priceCents,
    currency: signed.currency,
  };
  const expected = await hmac(secret, canonical(book, signed.exp));
  if (!timingSafeEqual(expected, signed.sig)) return { ok: false, reason: 'bad_signature' };
  if (signed.exp < nowSeconds) return { ok: false, reason: 'expired' };
  return { ok: true, book };
}
