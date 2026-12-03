# Книжен списък — Book Wishlist

**Live:** https://book-wishlist-hristo3.vercel.app

A wishlist of books you want to buy. You **search Ozone.bg and pick a book from the results**, like in an online shop. Each saved book keeps its **title, cover picture and direct buy link**, plus the author, the price when you added it, and the date. It isn't a notes app: every entry is a real book chosen from the shop's results, and the server enforces that.

- **Account:** email + password. Creating one is instant, with no confirmation email.
- **Search** Ozone.bg → **Add** → it's in your list. Big searches have **Show more**.
- **Drag** to set your order, mark **Bought** (it moves to a "Bought" section), **Remove** (with Undo).
- **Bulgarian / English** switch, dark mode, installable on a phone (Share → Add to Home Screen).

---

## How it works

```
Browser ──same domain──▶ Vercel (project "book-wishlist", Hobby)
                          ├─ static app (React + Vite, built from book-wishlist/)
                          └─ /api/* Vercel Functions (Node, region fra1)
                               auth: signup · login · logout · me
                               books: list · add · update (position / bought) · delete
                               search: Ozone.bg product search (books only, 30 per page)
                                   │
                                   ▼
                          Neon Postgres (project "book-wishlist", Frankfurt, free plan)
                               users · sessions · wishlist_books   (schema: neon/0001_init.sql)
```

- **Login:** passwords are stored as bcrypt hashes. A session is a random token in an **httpOnly, Secure** cookie (30 days); the database keeps only its SHA-256.
- **Privacy:** every books query is filtered to the signed-in user, so nobody can see or change someone else's list.
- **Only real books:** `/api/search` signs every result (HMAC). `/api/books` accepts only a signed, unchanged result, so a title or buy link can't be made up or swapped.
- **Search:** Ozone's own product search (Algolia, the same one its website uses), filtered to Ozone's _book_ product type. That type also covers books without a category, such as imported editions like "Deep Work".

## Updating the app

Merging into `main` deploys automatically: Vercel is linked to this GitHub repository with root directory `book-wishlist`. Pull requests get preview deployments, which need your Vercel login to open.

The functions in `api/` are **generated**. After changing anything in `server/` or `shared/`, run:

```bash
npm run build:api
```

Then commit the updated `api/*.js` files. (They're pre-bundled so Vercel runs them without any import-resolution surprises.)

## Settings (Vercel → book-wishlist → Settings → Environment Variables)

| Name                    | What                                                             |
| ----------------------- | ---------------------------------------------------------------- |
| `DATABASE_URL`          | Neon connection string (pooled), database `wishlist`. Sensitive. |
| `RESULT_SIGNING_SECRET` | Random string that signs search results. Sensitive.              |
| `MAX_SEARCHES_PER_HOUR` | Optional, default 60 new searches per user per hour.             |

Changed a setting? Redeploy (Deployments → ⋯ → Redeploy) so it takes effect.

## Run it on your computer

Needs Node.js 22. Copy `.env.example` to `.env` and fill in `DATABASE_URL` (ideally a Neon _branch_, so you don't touch real data) and `RESULT_SIGNING_SECRET`. Then:

```bash
npm install
```

```bash
npm run start:local
```

Open http://localhost:3000. `npm run dev` runs only the user interface, without the API.

Checks: `npm test` · `npm run typecheck` · `npm run lint` · `npm run check:ozone` (searches the real Ozone).

The database test runs only against a disposable Neon branch:

```bash
TEST_DATABASE_URL=postgresql://… npx vitest run tests/neonStore.integration.test.ts
```

## Accounts and data

- Data lives in **Neon → project `book-wishlist` → database `wishlist`**. You can browse it in Neon's Tables view.
- **Forgotten password:** there's no reset email. Ask Claude to set a new password (it's a bcrypt hash in `users.password_hash`), or delete the user in Neon, which also deletes their books, and sign up again.
- The account and book from the old Supabase version (`hristopetkov08@gmail.com`) were copied over with the same password.

## If search stops working

The app says "Ozone.bg isn't responding". Run `npm run check:ozone`:

- **HTTP 401/403 from Algolia:** Ozone changed its public search key.
  1. Open https://www.ozone.bg/catalogsearch/result/?q=kniga → **View page source** → search for `applicationId`.
  2. Copy `applicationId`, `indexName` and the `apiKey` that decodes to text containing `visibility_search` into `DEFAULT_OZONE_CONFIG` in `shared/shops/ozone.ts`.
  3. Run `npm run build:api`, commit and merge.
- **Results look wrong:** Ozone may have renumbered its book product type. See `BOOK_FILTER` in `shared/shops/ozone.ts`. Until it's fixed, the code falls back to keeping only results that have an author or publisher.

Why only Ozone: Libristo, Ciela and Orange Center block automated search with a Cloudflare bot check.

## Project structure

```
book-wishlist/
├── src/            React app (pages, components, i18n BG/EN, lib/api.ts → /api)
├── server/         API logic: accounts.ts, session.ts, handlers.ts (search, add), neonStore.ts, vercel.ts
├── shared/         Ozone search adapter, result signing, types (also used by the app)
├── api/            GENERATED Vercel Functions (npm run build:api)
├── neon/           0001_init.sql — database schema
├── tests/          Vitest unit tests + saved real Ozone responses
├── scripts/        build-api.mjs, local-server.mjs, ozone.live.test.ts
└── vercel.json     SPA rewrites + security headers
```

## Limits

- **One shop** (see above). Prices are saved when you add a book and aren't updated later.
- **Rate limits** (60 searches per user per hour, 10 sign-ups per IP per hour, 10 wrong passwords per email + IP per 15 minutes) are counted per server instance, so they're soft limits.
- **Free plans:** Vercel Hobby is for personal, non-commercial use. Neon's free plan scales the database to zero when idle, so the first request after a quiet period takes about a second longer.
