// Netlify scheduled function: every 15 minutes, send missed-lead follow-ups and 24h
// booking reminders (same code as GET /api/cron). Runs only on the published deploy.
import type { Config } from '@netlify/functions';
import { getSql } from '../../src/lib/db';
import { sendFollowups, sendReminders } from '../../src/lib/jobs';

export default async () => {
  const sql = getSql();
  const followups = await sendFollowups(sql);
  const reminders = await sendReminders(sql);
  console.log(JSON.stringify({ at: 'scheduled-jobs', followups, reminders }));
};

export const config: Config = {
  schedule: '*/15 * * * *', // every 15 minutes (UTC; the jobs themselves use exact times)
};
