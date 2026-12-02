// Entry points for the Vercel Functions. `npm run build:api` bundles each route into one
// self-contained file under api/ (see scripts/build-api.mjs), which is what Vercel deploys.
//
// Environment (Vercel → Project → Settings → Environment Variables):
//   DATABASE_URL            Neon connection string (sensitive)
//   RESULT_SIGNING_SECRET   random string; signs search results so only real books can be added (sensitive)
//   MAX_SEARCHES_PER_HOUR   optional, default 60

import { neon } from '@neondatabase/serverless';
import bcrypt from 'bcryptjs';
import { createOzoneAdapter } from '../shared/shops/ozone';
import { createAccountHandlers, createBookHandlers } from './accounts';
import { createAddBookHandler, createSearchHandler, json } from './handlers';
import { createNeonStore } from './neonStore';
import { cookieAuth } from './session';

type Handler = (req: Request) => Promise<Response>;

function build() {
  const url = process.env.DATABASE_URL;
  const signingSecret = process.env.RESULT_SIGNING_SECRET;
  if (!url || !signingSecret) throw new Error('Missing DATABASE_URL or RESULT_SIGNING_SECRET');
  const store = createNeonStore(neon(url));
  const auth = cookieAuth(store);
  const accounts = createAccountHandlers({
    accounts: store,
    hasher: { hash: (p) => bcrypt.hash(p, 10), verify: (p, h) => bcrypt.compare(p, h) },
  });
  const books = createBookHandlers({ sessions: store, books: store });
  return {
    signUp: accounts.signUp,
    logIn: accounts.logIn,
    logOut: accounts.logOut,
    me: accounts.me,
    listBooks: books.list,
    updateBook: books.update,
    removeBook: books.remove,
    addBook: createAddBookHandler({ auth, store, signingSecret }),
    search: createSearchHandler({
      auth,
      adapters: [createOzoneAdapter()],
      signingSecret,
      maxSearchesPerHour: Number(process.env.MAX_SEARCHES_PER_HOUR) || 60,
    }),
  };
}

let routes: ReturnType<typeof build> | null = null;

/** Wraps a route: builds dependencies once per instance, turns crashes into a JSON 500. */
export function route(name: keyof ReturnType<typeof build>): Handler {
  return async (req) => {
    try {
      routes ??= build();
      return await routes[name](req);
    } catch (error) {
      console.error(`[api/${name}]`, error);
      const missingConfig = error instanceof Error && error.message.startsWith('Missing ');
      return json({ error: missingConfig ? 'not_configured' : 'server_error' }, missingConfig ? 503 : 500);
    }
  };
}
