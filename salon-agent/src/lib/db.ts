// Postgres access (postgres.js).
// Works with local Postgres and with Supabase (use the "Transaction pooler" URL, port 6543).
//
// Node hosts (local dev, tests, Netlify, Vercel): one shared pool for the whole process.
// Cloudflare Workers: a connection may only be used by the request that opened it, so each
// request gets its own small client (found through the per-request context OpenNext sets up).
import postgres from 'postgres';

export type Sql = postgres.Sql;

let pool: Sql | null = null;
let testOverride = false;

/** OpenNext keeps the current request's Cloudflare context here (undefined outside Workers). */
const CF_CONTEXT = Symbol.for('__cloudflare-context__');
const perRequest = new WeakMap<object, Sql>();

function databaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set (see .env.example)');
  return url;
}

export function getSql(): Sql {
  if (testOverride && pool) return pool;
  const cfContext = (globalThis as Record<symbol, object | undefined>)[CF_CONTEXT];
  if (cfContext) {
    let sql = perRequest.get(cfContext);
    if (!sql) {
      // One connection per request; it closes itself shortly after the request goes idle.
      sql = createSql(databaseUrl(), { max: 1, idle_timeout: 5 });
      perRequest.set(cfContext, sql);
    }
    return sql;
  }
  pool ??= createSql(databaseUrl());
  return pool;
}

export function createSql(url: string, extra: postgres.Options<Record<string, postgres.PostgresType>> = {}): Sql {
  return postgres(url, {
    max: 5,
    // Supabase's transaction pooler does not support prepared statements.
    prepare: false,
    // numeric columns (prices) come back as JS numbers instead of strings.
    types: { numeric: { to: 1700, from: [1700], serialize: String, parse: Number } },
    onnotice: () => {},
    ...extra,
  });
}

/** Lets tests point the app at the test database. */
export function setSql(sql: Sql) {
  pool = sql;
  testOverride = true;
}
