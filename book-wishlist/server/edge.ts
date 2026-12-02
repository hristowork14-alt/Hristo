// Entry points for the Supabase Edge Functions. `npm run build:functions` bundles each into one
// self-contained file at supabase/functions/<name>/index.ts, which is what gets deployed.

import { DEFAULT_OZONE_CONFIG, createOzoneAdapter, type OzoneConfig } from '../shared/shops/ozone';
import { createAddBookHandler, createSearchHandler, createSignUpHandler, json } from './handlers';
import { createSupabaseServer } from './supabaseRest';

declare const Deno: {
  env: { get(name: string): string | undefined };
  serve(handler: (req: Request) => Response | Promise<Response>): void;
};

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Max-Age': '86400',
};

function env(name: string): string | null {
  return Deno.env.get(name) ?? null;
}

type Handler = (req: Request) => Promise<Response>;

/** SHA-256(label + secret) as hex: a separate key for one purpose, derived from a server secret. */
export async function deriveKey(secret: string, label: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${label}\n${secret}`));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function serve(name: string, build: () => Promise<Handler | null>) {
  let handler: Handler | null = null;
  Deno.serve(async (req) => {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    let res: Response;
    try {
      handler ??= await build();
      res = handler ? await handler(req) : json({ error: 'not_configured' }, 503);
    } catch (error) {
      console.error(`[${name}] unexpected error`, error);
      res = json({ error: 'server_error' }, 500);
    }
    for (const [k, v] of Object.entries(CORS)) res.headers.set(k, v);
    return res;
  });
}

async function server() {
  const url = env('SUPABASE_URL');
  const serviceKey = env('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !serviceKey) {
    console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
    return null;
  }
  // RESULT_SIGNING_SECRET is optional. Without it, the signing key is derived from the service-role
  // key (server-only, provided to every Edge Function), so no extra secret has to be configured.
  const signingSecret = env('RESULT_SIGNING_SECRET') ?? (await deriveKey(serviceKey, 'book-wishlist/result-signing/v1'));
  return { ...createSupabaseServer({ url, serviceKey }), signingSecret };
}

/** Optional overrides for Ozone's public search config, in case Ozone changes it. */
function ozoneConfig(): OzoneConfig {
  return {
    appId: env('OZONE_ALGOLIA_APP_ID') ?? DEFAULT_OZONE_CONFIG.appId,
    indexName: env('OZONE_ALGOLIA_INDEX') ?? DEFAULT_OZONE_CONFIG.indexName,
    apiKey: env('OZONE_ALGOLIA_KEY') ?? DEFAULT_OZONE_CONFIG.apiKey,
  };
}

export function serveSearch() {
  serve('search', async () => {
    const s = await server();
    return s
      ? createSearchHandler({
          auth: s.auth,
          adapters: [createOzoneAdapter({ config: ozoneConfig() })],
          signingSecret: s.signingSecret,
          maxSearchesPerHour: Number(env('MAX_SEARCHES_PER_HOUR')) || 60,
        })
      : null;
  });
}

export function serveAddBook() {
  serve('add-book', async () => {
    const s = await server();
    return s ? createAddBookHandler({ auth: s.auth, store: s.store, signingSecret: s.signingSecret }) : null;
  });
}

export function serveSignUp() {
  serve('sign-up', async () => {
    const s = await server();
    return s ? createSignUpHandler({ admin: s.admin }) : null;
  });
}
