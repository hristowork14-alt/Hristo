# Daily Habits

A simple personal habit tracker. Log in each day, tick off the habits you completed, and watch each habit's streak grow. Each habit has its own emoji sticker.

The look is a risograph-printed paper journal: paper-yellow page, ink, pink and teal riso inks, Times / Helvetica / Courier, halftone dots and tape. At the top of each day, a sticker sheet shows which habits are done (stamped) and which are still pending (faded).

<img src="docs/screenshot.png" alt="Daily view" width="320">

**Stack:** React 18 + TypeScript + Vite + Tailwind CSS, with **Supabase** for sign-up/login and the Postgres database. Data is stored per user on the server (protected by Row Level Security), so it follows you across devices and sessions.

## Features

- **Sign up / log in** with email and password (Supabase Auth).
- **Default habits** — every new account automatically gets:
  🚫🍔 No junk food · 🛏️ Sleep 8h+ · 🚫🎬 No short-form content · 📵 No phone before 12pm and 1 hour before bed · 🎨 15 min creativity block.
  (Seeded by a database trigger at sign-up, so it happens exactly once — habits you delete stay deleted.)
- **Daily check-in** — tap a habit to mark it done/not done for today. Use ◀ ▶ to go back and fix a previous day.
- **Add, edit, delete** habits from the app. Each habit has an **emoji icon**: pick one from the sticker sheet or type any emoji. If you don't pick one, the app suggests one from the name (e.g. "Read 10 pages" → 📚), falling back to ⭐.
- **Streaks** — each habit shows its current streak, recalculated instantly when you tick or untick.

### How streaks are counted

The streak is the number of consecutive days, ending today, on which the habit was marked done:

| Situation | Streak |
| --- | --- |
| Done today, and yesterday's streak was 4 | **5** |
| Done today, missed yesterday | **1** |
| Missed yesterday (or any day since), not yet done today | **0** |
| Done yesterday (streak 4), today not ticked *yet* | **4** — today isn't over, so it doesn't count as missed until midnight |

Days use your device's local calendar date, so "today" switches at your midnight.

## Try it without an account (demo mode)

```bash
cd habit-tracker
npm install
npm run dev:demo
```

Open the printed address (usually http://localhost:5173). In demo mode accounts and data live only in that browser's localStorage — useful for a look, not for real use.

## Set it up for real

### 1. Supabase (free tier is fine)

1. Create a project at https://supabase.com → **New project**.
2. **SQL Editor → New query**, paste all of [`supabase/migrations/0001_habits.sql`](supabase/migrations/0001_habits.sql), click **Run**. Then do the same with [`0002_habit_icons.sql`](supabase/migrations/0002_habit_icons.sql). Both are safe to run again.
3. **Table Editor** should now show `habits` and `habit_checks`, both with RLS enabled.
4. **Project Settings → Data API**: copy the **Project URL**. **Project Settings → API Keys**: copy the **Publishable key**.
5. **Authentication → URL Configuration**: set **Site URL** to where the app runs (e.g. `http://localhost:5173`, later your deployed URL) and add it under **Redirect URLs**. Sign-up confirmation emails link back there.
   *(Optional, for personal use: **Authentication → Sign In / Providers → Email** → turn off "Confirm email" to log in immediately after sign-up.)*

### 2. Run locally

```bash
cd habit-tracker
cp .env.example .env      # then paste the Project URL and Publishable key
npm install
npm run dev
```

### 3. Deploy (Netlify, Vercel, or any static host)

- **Netlify:** Add new project → import this repo → set **Base directory** to `habit-tracker` (it then uses `habit-tracker/netlify.toml`: build `npm run build`, publish `dist`). Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` as environment variables, deploy.
- Then add the deployed URL to Supabase's **Site URL / Redirect URLs** (step 1.5).

Both env values are public by design (they ship in the browser bundle); Row Level Security is what keeps each user's data private.

## Data model

```
habits        id, user_id → auth.users, name, icon, position, created_at
habit_checks  (habit_id, day) primary key, user_id   -- one row = done on that day; no row = not done
```

- RLS: a user can only read/write rows where `user_id = auth.uid()`, and can only add a check to one of their own habits.
- Deleting a habit deletes its check-ins; deleting an account deletes everything.
- Streaks are derived from `habit_checks` (not stored), so they can never drift out of sync — editing a past day immediately corrects the streak.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` / `npm run dev:demo` | Dev server (real Supabase / demo mode) |
| `npm run build` | Type-check and build to `dist/` |
| `npm test` | Unit tests for the streak logic and icon suggestions (`tests/`) |

## What was verified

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
  lib/streak.ts           streak calculation
  lib/dates.ts            local-date helpers
  lib/supabaseBackend.ts  Supabase data/auth
  lib/demoBackend.ts      localStorage stand-in for demo mode
supabase/migrations/0001_habits.sql
supabase/migrations/0002_habit_icons.sql
```
