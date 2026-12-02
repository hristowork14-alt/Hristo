// Live check of the Ozone adapter against the real shop: `npm run check:ozone`.
// Not part of `npm test` (it needs the internet). Checks that real books come back,
// covers load and buy links open the product page.
import { expect, it } from 'vitest';
import { createOzoneAdapter } from '../shared/shops/ozone';

const adapter = createOzoneAdapter();

it.each(['Дюн', 'Harry Potter', 'Малкият принц', 'Deep Work', 'Atomic Habits', '9780349411903'])(
  '"%s" returns real Ozone books',
  async (q) => {
    const started = Date.now();
    const { results, hasMore } = await adapter.search(q, AbortSignal.timeout(10_000));
    console.log(`\n"${q}": ${results.length} books${hasMore ? ' (more pages)' : ''} in ${Date.now() - started} ms`);
    expect(results.length).toBeGreaterThan(0);
    if (q === 'Deep Work' || q === '9780349411903') expect(results.map((r) => r.title)).toContain('Deep Work');
    if (q === 'Atomic Habits') expect(results.map((r) => r.title)).toContain('Atomic Habits');
    for (const book of results.slice(0, 3)) {
      const page = await fetch(book.url, { method: 'HEAD', redirect: 'manual' });
      const cover = book.coverUrl ? await fetch(book.coverUrl, { method: 'HEAD' }) : null;
      console.log(`  ${book.title} — ${book.author ?? '(no author)'} — ${book.priceCents ?? '-'} ${book.currency ?? ''}`);
      console.log(
        `    buy ${page.status} ${book.url}\n    cover ${cover ? `${cover.status} ${cover.headers.get('content-type')}` : 'none'}`,
      );
      expect(page.status).toBe(200);
      if (cover) expect(cover.headers.get('content-type')).toMatch(/^image\//);
    }
  },
  30_000,
);
