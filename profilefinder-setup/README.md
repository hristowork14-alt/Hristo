# ProfileFinder: move to a new Supabase project

The old Supabase project was paused, and the account that owns it is at Supabase's limit of 2 free active projects. These steps move ProfileFinder to a new free project under a second Supabase account. No code changes are needed.

## 1. Create the new Supabase project
1. Log out of Supabase, or use a private browser window, then **sign up with your second email**.
   Don't add your other Supabase account to this organization as Owner or Admin. That would count against its limit again.
2. Create a **Free** organization, then **New project**:
   - Name: `profilefinder`
   - Region: **Central EU (Frankfurt)**
   - Save the database password somewhere safe.
3. Open [`profilefinder-setup.sql`](profilefinder-setup.sql) on GitHub and click the **Copy raw file** icon (top right of the file). In Supabase, open **SQL Editor → New query**, paste, and click **Run** once.
   You should see "Success". The **Table Editor** should then list 7 tables, each labelled "RLS enabled": `profiles`, `bulk_jobs`, `bulk_job_rows`, `searches`, `search_results`, `search_cache`, `search_diagnostics`.
4. Open **Authentication → URL Configuration**:
   - **Site URL:** `https://profilefinder-hristo.netlify.app`
   - **Redirect URLs** (add both): `https://profilefinder-hristo.netlify.app/**` and `https://*--profilefinder-hristo.netlify.app/**`
   - Click **Save**.
5. Don't turn on CAPTCHA until after step 3 below, or nobody can log in.

## 2. Update Netlify
In Netlify, open `profilefinder-hristo` → **Project configuration → Environment variables** and replace these 4 values:

| Variable | Where to find the new value in Supabase |
|---|---|
| `VITE_SUPABASE_URL` | Project Settings → Data API → Project URL |
| `SUPABASE_URL` | the same Project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Project Settings → API Keys → Publishable key |
| `SUPABASE_SECRET_KEY` | API Keys → Secret key (tick "Contains secret values"; never share it) |

## 3. Redeploy
Go to **Deploys → Trigger deploy → Deploy project**. This only works once Netlify build credits are available again.

## 4. Test
Sign up on the live site, confirm the email, then run a search.

`profilefinder-setup.sql` is migrations `0001`–`0005` from the `profilefinder-app` repo, combined in order. Run it only on a new, empty project.
