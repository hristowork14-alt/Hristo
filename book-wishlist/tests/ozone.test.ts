import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import {
  BOOK_FILTER,
  DEFAULT_OZONE_CONFIG,
  HITS_PER_PAGE,
  ShopUnavailableError,
  createOzoneAdapter,
  mapOzoneHit,
  normalizeCoverUrl,
  normalizeProductUrl,
  parseOzoneConfig,
} from '../shared/shops/ozone';

const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');
const page = fixture('ozone-search-page.html');
const dune = JSON.parse(fixture('algolia-dune.json')) as { hits: unknown[] };
const potter = JSON.parse(fixture('algolia-harry-potter.json')) as { hits: unknown[] };

const SEARCH_KEY =
  'YWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYW51bWVyaWNGaWx0ZXJzPXZpc2liaWxpdHlfc2VhcmNoJTNEMQ==';

describe('parseOzoneConfig', () => {
  it('finds app id, index and the product-search key (not the other key)', () => {
    expect(parseOzoneConfig(page)).toEqual({ appId: 'TESTAPP123', indexName: 'ozoneBg_default', apiKey: SEARCH_KEY });
  });

  it('returns null when the page has no config (e.g. a bot-check page)', () => {
    expect(parseOzoneConfig('<html><title>Just a moment...</title></html>')).toBeNull();
  });
});

describe('normalizeProductUrl', () => {
  it('keeps Ozone product pages and strips tracking', () => {
    expect(normalizeProductUrl('https://www.ozone.bg/product/dyun/?utm_source=x#top')).toBe('https://www.ozone.bg/product/dyun/');
  });
  it.each(['http://www.ozone.bg/product/a/', 'https://evil.example/product/a/', 'https://www.ozone.bg/checkout/', 'javascript:alert(1)'])(
    'rejects %s',
    (url) => {
      expect(normalizeProductUrl(url)).toBeNull();
    },
  );
});

describe('normalizeCoverUrl', () => {
  it('turns the protocol-relative www URL into the https CDN URL', () => {
    expect(normalizeCoverUrl('//www.ozone.bg/media/catalog/product/cache/1/small_image/178x222/x/y/a.jpg')).toBe(
      'https://cdn.ozone.bg/media/catalog/product/cache/1/small_image/178x222/x/y/a.jpg',
    );
  });
  it('rejects other hosts, placeholders and empty values', () => {
    expect(normalizeCoverUrl('https://evil.example/media/a.jpg')).toBeNull();
    expect(normalizeCoverUrl('//www.ozone.bg/media/placeholder/default.jpg')).toBeNull();
    expect(normalizeCoverUrl(null)).toBeNull();
  });
});

describe('mapOzoneHit (real Algolia records)', () => {
  it('maps a book with one author and a EUR price', () => {
    expect(mapOzoneHit(dune.hits[0])).toEqual({
      shop: 'ozone',
      url: 'https://www.ozone.bg/product/dyun-tom-1-dyun-mesiyata-na-dyun-tvrada-koritsa/',
      title: 'Дюн - том 1: Дюн. Месията на Дюн (твърда корица)',
      author: 'Франк Хърбърт',
      coverUrl: expect.stringMatching(/^https:\/\/cdn\.ozone\.bg\/media\/catalog\/product\/.+\.jpg$/),
      priceCents: 1725,
      currency: 'EUR',
    });
  });

  it('joins several authors and handles books without an author', () => {
    const books = potter.hits.map(mapOzoneHit);
    expect(books.every((b) => b !== null)).toBe(true);
    expect(books.some((b) => b?.author === null)).toBe(true);
    const multi = dune.hits.map(mapOzoneHit).find((b) => b?.author?.includes(','));
    expect(multi?.author).toBe('Брайън Хърбърт, Кевин Дж. Андерсън');
  });

  it('drops records with a foreign buy link or no title', () => {
    expect(mapOzoneHit({ name: 'X', url: 'https://evil.example/product/x/', price: null })).toBeNull();
    expect(mapOzoneHit({ name: '  ', url: 'https://www.ozone.bg/product/x/', price: null })).toBeNull();
    expect(mapOzoneHit({ nope: true })).toBeNull();
  });

  it('decodes entities and keeps a missing price as null', () => {
    expect(mapOzoneHit({ name: 'Tom &amp; Jerry', url: 'https://www.ozone.bg/product/t/', price: null })).toMatchObject({
      title: 'Tom & Jerry',
      priceCents: null,
      currency: null,
    });
  });
});

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

const deepWork = JSON.parse(fixture('algolia-deep-work.json')) as { hits: unknown[] };

function algoliaParams(init?: RequestInit): URLSearchParams {
  return new URLSearchParams((JSON.parse(String(init?.body)) as { params: string }).params);
}

describe('createOzoneAdapter', () => {
  it('reads the config once, searches all books by product type, and maps the hits', async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const u = String(url);
      if (u.startsWith('https://www.ozone.bg/')) return new Response(page);
      expect(u).toBe('https://testapp123-dsn.algolia.net/1/indexes/ozoneBg_default_products/query');
      const params = algoliaParams(init);
      expect(params.get('query')).toBe('дюн');
      expect(params.get('filters')).toBe(BOOK_FILTER);
      expect(params.get('facetFilters')).toBeNull(); // no category filter: uncategorised books count too
      expect(params.get('page')).toBe('0');
      expect(params.get('hitsPerPage')).toBe(String(HITS_PER_PAGE));
      return jsonResponse({ ...dune, nbPages: 1 });
    });
    const adapter = createOzoneAdapter({ fetch: fetchMock as typeof fetch, config: null });
    const first = await adapter.search('дюн', new AbortController().signal);
    await adapter.search('дюн', new AbortController().signal);
    expect(first.results).toHaveLength(dune.hits.length);
    expect(first.hasMore).toBe(false);
    expect(fetchMock.mock.calls.filter(([u]) => String(u).startsWith('https://www.ozone.bg/'))).toHaveLength(1);
  });

  it('finds books that have no category on Ozone (real "Deep Work" record)', async () => {
    const fetchMock = vi.fn(async () => jsonResponse(deepWork));
    const { results } = await createOzoneAdapter({ fetch: fetchMock as typeof fetch }).search('deep work', new AbortController().signal);
    expect(results).toEqual([
      expect.objectContaining({ title: 'Deep Work', url: 'https://www.ozone.bg/product/deep-work/', priceCents: 2050, currency: 'EUR' }),
    ]);
  });

  it('asks for the requested page and reports whether more pages exist', async () => {
    const fetchMock = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      const p = Number(algoliaParams(init).get('page'));
      return jsonResponse({ hits: p === 0 ? dune.hits : potter.hits, nbPages: 2 });
    });
    const adapter = createOzoneAdapter({ fetch: fetchMock as typeof fetch });
    expect((await adapter.search('x', new AbortController().signal, 0)).hasMore).toBe(true);
    const second = await adapter.search('x', new AbortController().signal, 1);
    expect(second.hasMore).toBe(false);
    expect(second.results.length).toBeGreaterThan(0);
  });

  it('falls back to an unfiltered search (books only) if the product-type filter finds nothing', async () => {
    const mug = { name: 'Чаша Morello', url: 'https://www.ozone.bg/product/chasha/', price: null };
    const book = { name: 'Some Book', url: 'https://www.ozone.bg/product/some-book/', oz_books_publisher: 'Vintage', price: null };
    const fetchMock = vi.fn(async (_url: string | URL | Request, init?: RequestInit) =>
      algoliaParams(init).get('filters') ? jsonResponse({ hits: [], nbPages: 0 }) : jsonResponse({ hits: [mug, book], nbPages: 1 }),
    );
    const { results, hasMore } = await createOzoneAdapter({ fetch: fetchMock as typeof fetch }).search('x', new AbortController().signal);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(results.map((r) => r.title)).toEqual(['Some Book']);
    expect(hasMore).toBe(false);
  });

  it('by default uses the built-in config and never loads the Ozone page', async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      expect(String(url)).toBe('https://0r5nn8qy7x-dsn.algolia.net/1/indexes/ozoneBg_default_products/query');
      expect((init?.headers as Record<string, string>)['X-Algolia-API-Key']).toBe(DEFAULT_OZONE_CONFIG.apiKey);
      return jsonResponse(dune);
    });
    const adapter = createOzoneAdapter({ fetch: fetchMock as typeof fetch });
    expect((await adapter.search('дюн', new AbortController().signal)).results).toHaveLength(dune.hits.length);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('re-reads the page once when Algolia rejects the key', async () => {
    let algoliaCalls = 0;
    const fetchMock = vi.fn(async (url: string | URL | Request) => {
      if (String(url).startsWith('https://www.ozone.bg/')) return new Response(page);
      algoliaCalls++;
      return algoliaCalls === 1 ? jsonResponse({ message: 'Invalid API key' }, 403) : jsonResponse(potter);
    });
    const adapter = createOzoneAdapter({ fetch: fetchMock as typeof fetch });
    const { results } = await adapter.search('harry potter', new AbortController().signal);
    expect(results.length).toBeGreaterThan(0);
    expect(fetchMock.mock.calls.filter(([u]) => String(u).startsWith('https://www.ozone.bg/'))).toHaveLength(1);
  });

  it('fails clearly when the key is rejected and the page is blocked too', async () => {
    const fetchMock = vi.fn(async () => new Response('Just a moment...', { status: 403 }));
    const adapter = createOzoneAdapter({ fetch: fetchMock as typeof fetch });
    await expect(adapter.search('x', new AbortController().signal)).rejects.toThrow(ShopUnavailableError);
  });
});
