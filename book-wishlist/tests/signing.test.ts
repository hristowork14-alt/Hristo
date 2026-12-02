import { describe, expect, it } from 'vitest';
import { SIGNATURE_TTL_SECONDS, signBook, verifyBook } from '../shared/signing';
import { searchShops } from '../shared/shops';
import type { BookResult } from '../shared/types';

const book: BookResult = {
  shop: 'ozone',
  url: 'https://www.ozone.bg/product/dyun/',
  title: 'Дюн',
  author: 'Франк Хърбърт',
  coverUrl: 'https://cdn.ozone.bg/media/a.jpg',
  priceCents: 1725,
  currency: 'EUR',
};
const SECRET = 'test-secret-0123456789';
const NOW = 1_800_000_000;

describe('signBook / verifyBook', () => {
  it('accepts an untouched signed result', async () => {
    const signed = await signBook(book, SECRET, NOW);
    expect(signed.exp).toBe(NOW + SIGNATURE_TTL_SECONDS);
    await expect(verifyBook(signed, SECRET, NOW + 10)).resolves.toEqual({ ok: true, book });
  });

  it.each([
    ['title', { title: 'Something else' }],
    ['buy link', { url: 'https://evil.example/' }],
    ['price', { priceCents: 1 }],
    ['cover', { coverUrl: null }],
    ['expiry', { exp: NOW + 999_999 }],
  ])('rejects a changed %s', async (_, change) => {
    const signed = await signBook(book, SECRET, NOW);
    await expect(verifyBook({ ...signed, ...change }, SECRET, NOW)).resolves.toEqual({ ok: false, reason: 'bad_signature' });
  });

  it('rejects another secret and expired results', async () => {
    const signed = await signBook(book, SECRET, NOW);
    await expect(verifyBook(signed, 'other-secret', NOW)).resolves.toMatchObject({ ok: false, reason: 'bad_signature' });
    await expect(verifyBook(signed, SECRET, NOW + SIGNATURE_TTL_SECONDS + 1)).resolves.toMatchObject({ ok: false, reason: 'expired' });
  });
});

describe('searchShops', () => {
  it('returns working shops and lists failing ones', async () => {
    const result = await searchShops(
      [
        { id: 'ozone', search: async () => ({ results: [book], hasMore: true }) },
        {
          id: 'ozone',
          search: async () => {
            throw new Error('down');
          },
        },
      ],
      'q',
      1000,
    );
    expect(result).toEqual({ results: [book], failedShops: ['ozone'], hasMore: true });
  });

  it('times out slow shops', async () => {
    const slow = {
      id: 'ozone' as const,
      search: (_q: string, signal: AbortSignal) =>
        new Promise<{ results: BookResult[]; hasMore: boolean }>((_, reject) =>
          signal.addEventListener('abort', () => reject(new Error('aborted'))),
        ),
    };
    await expect(searchShops([slow], 'q', 20)).resolves.toEqual({ results: [], failedShops: ['ozone'], hasMore: false });
  });
});
