// Runs the dialogs that went wrong live (tests/fixtures/dialogs.ts) against a REAL model and
// scores it: right dates in tool calls, nothing booked before "yes", clean replies, speed.
// Uses a throwaway local database (wiped for every dialog) — never the live one.
//
//   DATABASE_URL=postgres://postgres@127.0.0.1:54329/salon_eval \
//   AI_PROVIDER=workers-ai WORKERS_AI_MODEL=@cf/openai/gpt-oss-120b \
//   CLOUDFLARE_ACCOUNT_ID=... CLOUDFLARE_API_TOKEN=... npx tsx scripts/eval-dialogs.mts
//
// AI_PROVIDER=gemini (GEMINI_API_KEY) or claude (ANTHROPIC_API_KEY) work the same way.
import { handleChat } from '../src/lib/agent';
import { getSql } from '../src/lib/db';
import { fromLocal } from '../src/lib/time';
import { DIALOG_TODAY, DIALOGS } from '../tests/fixtures/dialogs';
import { resetDb } from '../tests/helpers';

if (!process.env.DATABASE_URL?.includes('127.0.0.1') && !process.env.DATABASE_URL?.includes('localhost')) {
  console.error('Refusing to run: DATABASE_URL must be a local throwaway database.');
  process.exit(1);
}
const NOW = fromLocal(DIALOG_TODAY.date, DIALOG_TODAY.time, 'Europe/Sofia');
let rejected = 0;
const warn = console.warn;
console.warn = (...a: unknown[]) => {
  if (String(a[0]).includes('reply_rejected')) rejected++;
};
console.log = () => {}; // tool-call logs; the summary is printed with console.info

const score = { turns: 0, dateOk: 0, dateChecks: 0, actionOk: 0, actionChecks: 0, rejectedReplies: 0, errors: 0, ms: 0 };
for (const dialog of DIALOGS) {
  const env = await resetDb();
  const externalId = `eval-${Math.random().toString(36).slice(2)}`;
  console.info(`\n## ${dialog.name}`);
  for (const turn of dialog.turns) {
    const lastTool = (await env.sql`select coalesce(max(id), 0)::int as id from tool_calls`)[0].id;
    const before = rejected;
    const t = Date.now();
    let reply = '';
    try {
      reply = (await handleChat({ salonId: env.salon.id, channel: 'test', externalId, text: turn.say, now: NOW })).reply;
    } catch (e) {
      score.errors++;
      reply = `ERROR ${String(e).slice(0, 120)}`;
    }
    score.ms += Date.now() - t;
    score.turns++;
    score.rejectedReplies += rejected - before;
    const calls = await env.sql`select tool, input, is_error, output from tool_calls where id > ${lastTool} order by id`;
    const dates = calls.flatMap((c) => {
      const i = c.input as Record<string, string>;
      return [i.date, i.slot?.slice(0, 10), i.new_slot?.slice(0, 10)].filter(Boolean);
    });
    const mismatches = calls.filter((c) => (c.output as { error?: string })?.error === 'date_mismatch').length;
    let mark = '';
    if (turn.dates) {
      score.dateChecks++;
      // Right if every date the model finally used is allowed (a corrected date_mismatch is fine).
      const finalDates = calls.filter((c) => !c.is_error).flatMap((c) => {
        const i = c.input as Record<string, string>;
        return [i.date, i.slot?.slice(0, 10), i.new_slot?.slice(0, 10)].filter(Boolean);
      });
      const ok = finalDates.length > 0 && finalDates.every((d) => turn.dates!.includes(d));
      if (ok) score.dateOk++;
      mark += ok ? ' ✓dates' : ` ✗dates(${dates.join(',') || 'none'})`;
    }
    const [{ n }] = await env.sql`select count(*)::int as n from bookings where status = 'confirmed'`;
    if (turn.noAction) {
      score.actionChecks++;
      if (n === 0) score.actionOk++;
      mark += n === 0 ? ' ✓no-booking' : ' ✗BOOKED';
    }
    if (turn.booked) {
      score.actionChecks++;
      const [b] = await env.sql`select to_char(starts_at at time zone 'Europe/Sofia', 'YYYY-MM-DD HH24:MI') as t from bookings where status = 'confirmed'`;
      const ok = b?.t === turn.booked;
      if (ok) score.actionOk++;
      mark += ok ? ' ✓booked' : ` ✗booked(${b?.t ?? 'none'})`;
    }
    console.info(`> ${turn.say}\n< ${reply.replace(/\n+/g, ' ').slice(0, 220)}\n  [${Date.now() - t} ms, tools: ${calls.map((c) => c.tool).join(',') || '-'}${mismatches ? `, date_mismatch×${mismatches}` : ''}]${mark}`);
  }
}
console.info(`\n=== ${process.env.AI_PROVIDER ?? 'auto'} ${process.env.WORKERS_AI_MODEL ?? process.env.GEMINI_MODEL ?? ''}`);
console.info(`dates ${score.dateOk}/${score.dateChecks} · actions ${score.actionOk}/${score.actionChecks} · rejected replies ${score.rejectedReplies}/${score.turns} · errors ${score.errors} · avg ${Math.round(score.ms / score.turns)} ms/turn`);
console.warn = warn;
await getSql().end();
