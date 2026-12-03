# Daily Habits

A simple personal habit tracker. Log in each day, tick off the habits you completed, and watch each habit's streak grow. Each habit has its own emoji sticker.

The look is a risograph-printed paper journal: paper-yellow page, ink, pink and teal riso inks, Times / Helvetica / Courier, halftone dots and tape. At the top of each day, a sticker sheet shows which habits are done (stamped) and which are still pending (faded).

<img src="docs/screenshot.png" alt="Daily view" width="320">

**Stack:** React 18 + TypeScript + Vite + Tailwind CSS, hosted on **Vercel**. **Neon** provides sign-up/login (Managed Better Auth) and the Postgres database, reached from the browser through Neon's Data API. Data is stored per user on the server (protected by Row Level Security), so it follows you across devices and sessions.

## Features

- **Sign up / log in** with email and password (Neon Managed Better Auth). No confirmation email: sign-up logs you straight in.
- **Default habits** — every new account automatically gets:
  🚫🍔 No junk food · 🛏️ Sleep 8h+ · 🚫🎬 No short-form content · 📵 No phone before 12pm and 1 hour before bed · 🎨 15 min creativity block.
  (Seeded by a database function the first time the account loads, exactly once — habits you delete stay deleted.)
- **Daily check-in** — tap a habit to mark it done/not done for today. Use ◀ ▶ to go back and fix a previous day.
- **Add, edit, delete** habits from the app. Each habit has an **emoji icon**: pick one from the sticker sheet or type any emoji. If you don't pick one, the app suggests one from the name (e.g. "Read 10 pages" → 📚), falling back to ⭐.
- **Streaks** — each habit shows its current streak, recalculated instantly when you tick or untick.
- **Longest streak** — under each streak: `best 12`, your longest run ever for that habit. While you're on a personal best, it shows a pink **record** stamp instead.

### How streaks are counted

The streak is the number of consecutive days, ending today, on which the habit was marked done:

| Situation | Streak |
| --- | --- |
| Done today, and yesterday's streak was 4 | **5** |
| Done today, missed yesterday | **1** |
| Missed yesterday (or any day since), not yet done today | **0** |
| Done yesterday (streak 4), today not ticked *yet* | **4** — today isn't over, so it doesn't count as missed until midnight |

The **longest streak** is the longest run of consecutive done days anywhere in the habit's history. It is calculated from the saved check-ins (not stored separately), so it is the same on every device, and if you untick a past day to fix a mistake it corrects itself.

Days use your device's local calendar date, so "today" switches at your midnight.

## Try it without an account (demo mode)

```bash
cd habit-tracker
npm install
npm run dev:demo
```

Open the printed address (usually http://localhost:5173). In demo mode accounts and data live only in that browser's localStorage — useful for a look, not for real use.

## Set it up for real

### 1. Neon (free tier is fine)

1. Create a project at https://console.neon.tech (region close to you).
2. **Postgres database → Data API → Enable**, with **Managed Better Auth** (the default). Email + password sign-up is on by default; leave email verification optional.
3. **SQL Editor**: paste all of [`neon/0001_init.sql`](neon/0001_init.sql) and run it. It is safe to run again.
4. **Connect**: take the host and database name and write them as `https://<host>/<database>` (no username, password or query parameters). That is `VITE_NEON_URL`.
5. **Auth → Settings → Trusted domains**: add your deployed address (e.g. `https://daily-habits-hristo.vercel.app`). Localhost is allowed for development.

### 2. Run locally

```bash
cd habit-tracker
cp .env.example .env      # then paste your VITE_NEON_URL
npm install
npm run dev
```

### 3. Deploy on Vercel

New project → import this repo → **Root Directory** `habit-tracker` (Vite is detected; `vercel.json` adds the single-page-app rewrite). Add `VITE_NEON_URL` as an environment variable, deploy, then add the address to Neon's trusted domains (step 1.5).

`VITE_NEON_URL` is public by design (it ships in the browser bundle); Row Level Security is what keeps each user's data private.

## Data model

```
habits        id, user_id (login id), name, icon, position, created_at
habit_checks  (habit_id, day) primary key, user_id   -- one row = done on that day; no row = not done
habit_seeded  user_id                                 -- account already got its default habits
```

- RLS: a user can only read/write rows where `user_id = auth.user_id()`, and can only add a check to one of their own habits. Requests without a login are refused.
- Deleting a habit deletes its check-ins.
- Current and longest streaks are derived from `habit_checks` (not stored), so they can never drift out of sync — editing a past day immediately corrects both.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` / `npm run dev:demo` | Dev server (real Neon / demo mode) |
| `npm run build` | Type-check and build to `dist/` |
| `npm test` | Unit tests for the streak logic (current + longest) and icon suggestions (`tests/`) |

## What was verified

**Move to Neon + Vercel, and longest streaks:**
- 20 unit tests pass (16 streak, including 7 for the longest streak, plus 4 icon tests); the build passes.
- Demo walkthrough, 29 checks at phone width: everything below, plus record/best display, a best that survives a broken run, and a best that recalculates when a past day is unticked.
- Live against the Neon database (repeated runs, all passing): sign-up straight into the 5 defaults with icons; streak 1/2/3, reset after a missed day, untick; record and best shown; edit, add and delete; the same habits, streaks and bests from a second browser profile; second account isolated; log out.
- Security through the real Data API with a second user's login: another user's habit can't be read, changed, deleted or ticked; the seeding table is off-limits; requests without a login are refused (401). Confirmed in the database afterwards.
- Fixed along the way: login didn't switch the screen; a fast untick → re-tick could save the wrong state; right after login (while the database wakes from idle) the first requests could load an empty list — every load now waits until the login is confirmed. The temporary test accounts were deleted.

**Earlier, on the previous Supabase/Netlify setup** (kept for history):


**Icon redesign:** 13 unit tests pass (9 streak + 4 icon), as does the build. A 23-step browser walkthrough in demo mode passed at phone and desktop width:
- defaults with icons;
- streak increment, reset after a miss, untick, independent streaks;
- the sticker sheet;
- editing a habit's name and icon;
- suggested and fallback icons, and custom emoji;
- delete, persistence across reload and re-login, and a second account isolated;
- no horizontal scroll.

`0002_habit_icons.sql` is applied to the live project, and existing habits got their icons. A browser test against the live database with two temporary accounts passed: icons seeded, an icon edit and an added habit visible from a second browser profile, streaks unchanged, second account isolated. The test accounts were deleted afterwards.

**Original build:**

- `npm run build` (incl. type-check) and `npm test` (9 streak tests: increment, reset after a miss, restart, untick, month/year/DST boundaries) pass.
- The SQL migration was run twice on a local PostgreSQL with a stand-in for Supabase's `auth` schema: defaults seeded once per new user; user B cannot read, edit, delete or check user A's habits; anonymous access denied; deletes cascade.
- Browser walkthrough (Playwright, demo mode, 390 px wide): sign-up seeds 5 defaults, ticking/unticking updates the streak immediately, a missed day resets to 0, add/rename/delete work, data persists across reload and log-out/log-in, a second account is isolated, no horizontal scrolling.
- **Live Supabase project** (`daily-habits`, Frankfurt): the migration is applied and the security advisor reports no issues. The real build was tested in a browser against it with two temporary accounts: defaults seeded, a 3-day streak and a reset to 0 after a missed day, untick → 2, rename/add/delete, the same data on a second "device" (separate browser profile), and the second account isolated. The test accounts were deleted afterwards.

## Project structure

```
src/
  App.tsx                 auth gate
  components/AuthForm.tsx sign up / log in
  components/HabitsPage.tsx daily view, day navigation, add habit
  components/HabitRow.tsx  toggle, sticker, streak, edit (name + icon), delete
  components/IconPicker.tsx emoji sticker picker
  components/Sticker.tsx  the emoji sticker
  lib/icons.ts            icon choices and name-based suggestions
  lib/streak.ts           current and longest streak
  lib/dates.ts            local-date helpers
  lib/neonBackend.ts      Neon auth + Data API
  lib/demoBackend.ts      localStorage stand-in for demo mode
neon/0001_init.sql
```
