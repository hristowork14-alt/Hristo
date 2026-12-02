// Ozone.bg search adapter.
//
// Ozone's own search page runs Algolia in the visitor's browser with a public, search-only key that
// is embedded in the page. We query the same product index the same way, limited to books.
//
// Ozone's website (behind Cloudflare) refuses requests from cloud servers such as Supabase Edge
// Functions, but Algolia does not. So we start from a known config (DEFAULT_OZONE_CONFIG) and only
// try to re-read it from the page if Algolia ever rejects the key (e.g. Ozone rotated it).
//
// Everything that comes back is validated: only https product links on www.ozone.bg and covers on
// Ozone's own image hosts are kept.

import * as z from 'zod/mini';
import { toCents } from '../price';
import type { BookResult } from '../types';
import type { ShopAdapter } from './types';

export const OZONE_SEARCH_PAGE = 'https://www.ozone.bg/catalogsearch/result/?q=kniga';
const CONFIG_TTL_MS = 24 * 60 * 60 * 1000;
export const HITS_PER_PAGE = 30;
/**
 * Ozone's product type for books. Every book has it, including supplier-stock and imported
 * editions that have no category (e.g. "Deep Work"), so it finds far more books than filtering by
 * the "Книги и учебници" category. Mugs, toys, games and merchandise use other types.
 */
export const BOOK_FILTER = 'attribute_set_id=12';

export interface OzoneConfig {
  appId: string;
  indexName: string;
  apiKey: string;
}

/**
 * The public search config from Ozone's search page (read 2026-12-01). The key is search-only and
 * restricted by Ozone to `visibility_search=1`. If search stops working because Ozone changed it,
 * copy the new values from the page source (search for "applicationId") into here or into the
 * OZONE_ALGOLIA_* function settings, then rebuild and redeploy the functions (see README).
 */
export const DEFAULT_OZONE_CONFIG: OzoneConfig = {
  appId: '0R5NN8QY7X',
  indexName: 'ozoneBg_default',
  apiKey:
    'M2ViZDAyZGI4MTY5ZDhlYWY4Y2FjYjIxMzgwODZlYWE2MzQzZGY3MzhkZjY0ODJkOWU5NDJiY2JlMzJmZDRiZmZpbHRlcnM9Jm51bWVyaWNGaWx0ZXJzPXZpc2liaWxpdHlfc2VhcmNoJTNEMQ==',
};

export class ShopUnavailableError extends Error {}

/** Reads the Algolia app id, index and search key out of Ozone's search page HTML. */
export function parseOzoneConfig(html: string): OzoneConfig | null {
  const appId = /"applicationId":"([A-Za-z0-9]{6,20})"/.exec(html)?.[1];
  const indexName = /"indexName":"([A-Za-z0-9_-]{3,80})"/.exec(html)?.[1];
  const keys = [...new Set([...html.matchAll(/"apiKey":"([A-Za-z0-9+/=_-]{20,400})"/g)].map((m) => m[1]!))];
  if (!appId || !indexName || keys.length === 0) return null;
  // The page holds more than one key. The product-search key is a "secured" key whose decoded
  // restrictions mention visibility_search; fall back to the longest key.
  const decode = (k: string) => {
    try {
      return atob(k);
    } catch {
      return '';
    }
  };
  const apiKey = keys.find((k) => decode(k).includes('visibility_search')) ?? [...keys].sort((a, b) => b.length - a.length)[0]!;
  return { appId, indexName, apiKey };
}

const hitSchema = z.object({
  name: z.string(),
  url: z.string(),
  image_url: z.optional(z.nullable(z.string())),
  oz_books_author: z.optional(z.nullable(z.union([z.string(), z.array(z.string())]))),
  price: z.optional(z.nullable(z.object({ EUR: z.optional(z.object({ default: z.optional(z.number()) })) }))),
});

const responseSchema = z.object({ hits: z.array(z.unknown()), nbPages: z.optional(z.number()) });

/** Records that carry book data (author or publisher). Used only by the no-filter fallback. */
function looksLikeBook(raw: unknown): boolean {
  const r = raw as { oz_books_author?: unknown; oz_books_publisher?: unknown } | null;
  const present = (v: unknown) => (Array.isArray(v) ? v.length > 0 : typeof v === 'string' && v.trim() !== '');
  return present(r?.oz_books_author) || present(r?.oz_books_publisher);
}

const ENTITIES: Record<string, string> = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ', '#39': "'" };

function cleanText(value: string): string {
  return value
    .replace(/&(amp|quot|apos|lt|gt|nbsp|#39);/g, (_, e: string) => ENTITIES[e] ?? '')
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Only https://www.ozone.bg/product/... links count as a buy link. */
export function normalizeProductUrl(raw: string): string | null {
  try {
    const url = new URL(raw, 'https://www.ozone.bg');
    if (url.protocol !== 'https:' || url.hostname !== 'www.ozone.bg' || !url.pathname.startsWith('/product/')) return null;
    url.search = '';
    url.hash = '';
    return url.toString();
  } catch {
    return null;
  }
}

/**
 * Algolia gives covers as protocol-relative www.ozone.bg URLs that redirect to cdn.ozone.bg.
 * We store the final CDN URL (https) so the browser loads it directly.
 */
export function normalizeCoverUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const url = new URL(raw.startsWith('//') ? `https:${raw}` : raw);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    if (url.hostname !== 'www.ozone.bg' && url.hostname !== 'cdn.ozone.bg') return null;
    if (!url.pathname.startsWith('/media/')) return null;
    if (/placeholder/i.test(url.pathname)) return null;
    url.protocol = 'https:';
    url.hostname = 'cdn.ozone.bg';
    return url.toString();
  } catch {
    return null;
  }
}

export function mapOzoneHit(raw: unknown): BookResult | null {
  const parsed = hitSchema.safeParse(raw);
  if (!parsed.success) return null;
  const hit = parsed.data;
  const url = normalizeProductUrl(hit.url);
  const title = cleanText(hit.name);
  if (!url || !title) return null;
  const authors = hit.oz_books_author == null ? [] : Array.isArray(hit.oz_books_author) ? hit.oz_books_author : [hit.oz_books_author];
  const author = authors.map(cleanText).filter(Boolean).join(', ') || null;
  const priceCents = toCents(hit.price?.EUR?.default);
  return {
    shop: 'ozone',
    url,
    title: title.slice(0, 300),
    author: author?.slice(0, 200) ?? null,
    coverUrl: normalizeCoverUrl(hit.image_url),
    priceCents,
    currency: priceCents == null ? null : 'EUR',
  };
}

export interface OzoneAdapterOptions {
  fetch?: typeof fetch;
  now?: () => number;
  /** Starting config. Defaults to DEFAULT_OZONE_CONFIG; pass null to always read it from the page. */
  config?: OzoneConfig | null;
}

export function createOzoneAdapter(options: OzoneAdapterOptions = {}): ShopAdapter {
  const doFetch = options.fetch ?? fetch;
  const now = options.now ?? Date.now;
  const initial = options.config === undefined ? DEFAULT_OZONE_CONFIG : options.config;
  let cached: { config: OzoneConfig; at: number } | null = initial ? { config: initial, at: Infinity } : null;

  async function loadConfig(signal: AbortSignal, force: boolean): Promise<OzoneConfig> {
    if (!force && cached && (cached.at === Infinity || now() - cached.at < CONFIG_TTL_MS)) return cached.config;
    const res = await doFetch(OZONE_SEARCH_PAGE, {
      signal,
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; BookWishlist/1.0)', Accept: 'text/html' },
    });
    if (!res.ok) throw new ShopUnavailableError(`Ozone search page HTTP ${res.status}`);
    const config = parseOzoneConfig(await res.text());
    if (!config) throw new ShopUnavailableError('Ozone search config not found in page');
    cached = { config, at: now() };
    return config;
  }

  async function query(config: OzoneConfig, q: string, page: number, filter: string | null, signal: AbortSignal): Promise<Response> {
    const params = new URLSearchParams({
      query: q,
      page: String(page),
      hitsPerPage: String(HITS_PER_PAGE),
      attributesToRetrieve: JSON.stringify(['name', 'url', 'image_url', 'oz_books_author', 'oz_books_publisher', 'price']),
      attributesToHighlight: '[]',
    });
    if (filter) params.set('filters', filter);
    const host = `${config.appId.toLowerCase()}-dsn.algolia.net`;
    return doFetch(`https://${host}/1/indexes/${encodeURIComponent(`${config.indexName}_products`)}/query`, {
      method: 'POST',
      signal,
      headers: {
        'X-Algolia-Application-Id': config.appId,
        'X-Algolia-API-Key': config.apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ params: params.toString() }),
    });
  }

  async function run(q: string, page: number, filter: string | null, signal: AbortSignal) {
    let config = await loadConfig(signal, false);
    let res = await query(config, q, page, filter, signal);
    if (res.status === 401 || res.status === 403 || res.status === 404) {
      // The key or index changed: read the page again once.
      config = await loadConfig(signal, true);
      res = await query(config, q, page, filter, signal);
    }
    if (!res.ok) throw new ShopUnavailableError(`Ozone search HTTP ${res.status}`);
    const body = responseSchema.safeParse(await res.json());
    if (!body.success) throw new ShopUnavailableError('Unexpected Ozone search response');
    return { hits: body.data.hits, nbPages: body.data.nbPages ?? 0 };
  }

  return {
    id: 'ozone',
    async search(q, signal, page = 0) {
      let { hits, nbPages } = await run(q, page, BOOK_FILTER, signal);
      if (hits.length === 0 && page === 0) {
        // Safety net in case Ozone ever renumbers its product types: search everything and keep
        // only records with book data.
        const all = await run(q, page, null, signal);
        hits = all.hits.filter(looksLikeBook);
        nbPages = hits.length > 0 ? 1 : 0;
      }
      const seen = new Set<string>();
      const results: BookResult[] = [];
      for (const hit of hits) {
        const book = mapOzoneHit(hit);
        if (book && !seen.has(book.url)) {
          seen.add(book.url);
          results.push(book);
        }
      }
      return { results, hasMore: page + 1 < nbPages };
    },
  };
}
