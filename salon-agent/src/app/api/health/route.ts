// GET /api/health -> is the app wired up? (database, salon, AI, login). Reveals no secrets.
// With "Authorization: Bearer <CRON_SECRET>" and ?probe=pooler it also tries the Supabase
// pooler hosts for this project (aws-0/1/2-<region>) and says which one accepts the login.
import { NextResponse } from 'next/server';
import { aiProvider } from '@/lib/agent';
import { cfAi } from '@/lib/cloudflare';
import { createSql, getSql } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const clean = (e: unknown) => String((e as Error)?.message ?? e).replace(/postgres(ql)?:\/\/\S+/g, '[url]').slice(0, 200);

export async function GET(req: Request) {
  const url = new URL(req.url);
  const out: Record<string, unknown> = {
    database: 'unknown',
    ai:
      aiProvider() === 'gemini'
        ? (process.env.GEMINI_API_KEY ? 'gemini' : 'missing')
        : aiProvider() === 'workers-ai'
          ? (cfAi() || process.env.CLOUDFLARE_ACCOUNT_ID ? 'workers-ai' : 'missing')
          : process.env.ANTHROPIC_API_KEY
          ? (process.env.ANTHROPIC_BASE_URL?.includes('api.anthropic.com') !== false ? 'own key' : 'gateway')
          : 'missing',
    login: process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ? 'configured' : 'missing',
    telegram: process.env.TELEGRAM_BOT_TOKEN ? 'configured' : 'off',
  };
  try {
    const [row] = await getSql()`select count(*)::int as salons, (select count(*)::int from services where active) as services from salons`;
    out.database = 'ok';
    out.salons = row.salons;
    out.services = row.services;
  } catch (e) {
    out.database = `error: ${clean(e)}`;
  }

  const authorized = process.env.CRON_SECRET && req.headers.get('authorization') === `Bearer ${process.env.CRON_SECRET}`;
  if (authorized && url.searchParams.get('probe') === 'pooler' && process.env.DATABASE_URL) {
    const base = new URL(process.env.DATABASE_URL);
    const region = base.hostname.match(/aws-\d+-([a-z0-9-]+)\.pooler/)?.[1] ?? 'eu-central-1';
    const results: Record<string, string> = {};
    for (const i of [0, 1, 2]) {
      const host = `aws-${i}-${region}.pooler.supabase.com`;
      const candidate = new URL(base.toString());
      candidate.hostname = host;
      const sql = createSql(candidate.toString());
      try {
        await sql`select 1`;
        results[host] = 'ok';
      } catch (e) {
        results[host] = clean(e);
      } finally {
        await sql.end({ timeout: 1 }).catch(() => {});
      }
    }
    out.pooler = results;
  }
  console.log(JSON.stringify({ at: 'health', ...out }));
  return NextResponse.json(out, { status: out.database === 'ok' ? 200 : 503 });
}
