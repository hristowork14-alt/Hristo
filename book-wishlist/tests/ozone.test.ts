import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_OZONE_CONFIG,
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

describe('createOzoneAdapter', () => {
  it('reads the config once, queries books only and maps the hits', async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const u = String(url);
      if (u.startsWith('https://www.ozone.bg/')) return new Response(page);
      expect(u).toBe('https://testapp123-dsn.algolia.net/1/indexes/ozoneBg_default_products/query');
      const params = new URLSearchParams((JSON.parse(String(init?.body)) as { params: string }).params);
      expect(params.get('query')).toBe('дюн');
      expect(params.get('facetFilters')).toContain('categories.level0:Книги и учебници');
      return jsonResponse(dune);
    });
    const adapter = createOzoneAdapter({ fetch: fetchMock as typeof fetch, config: null });
    const first = await adapter.search('дюн', new AbortController().signal);
    await adapter.search('дюн', new AbortController().signal);
    expect(first).toHaveLength(dune.hits.length);
    expect(fetchMock.mock.calls.filter(([u]) => String(u).startsWith('https://www.ozone.bg/'))).toHaveLength(1);
  });

  it('by default uses the built-in config and never loads the Ozone page', async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      expect(String(url)).toBe('https://0r5nn8qy7x-dsn.algolia.net/1/indexes/ozoneBg_default_products/query');
      expect((init?.headers as Record<string, string>)['X-Algolia-API-Key']).toBe(DEFAULT_OZONE_CONFIG.apiKey);
      return jsonResponse(dune);
    });
    const adapter = createOzoneAdapter({ fetch: fetchMock as typeof fetch });
    expect(await adapter.search('дюн', new AbortController().signal)).toHaveLength(dune.hits.length);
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
    const results = await adapter.search('harry potter', new AbortController().signal);
    expect(results.length).toBeGreaterThan(0);
    expect(fetchMock.mock.calls.filter(([u]) => String(u).startsWith('https://www.ozone.bg/'))).toHaveLength(1);
  });

  it('fails clearly when the key is rejected and the page is blocked too', async () => {
    const fetchMock = vi.fn(async () => new Response('Just a moment...', { status: 403 }));
    const adapter = createOzoneAdapter({ fetch: fetchMock as typeof fetch });
    await expect(adapter.search('x', new AbortController().signal)).rejects.toThrow(ShopUnavailableError);
  });
});
