# Книжен списък — Book Wishlist

A wishlist of books you want to buy. You **search a bookshop and pick a book from the results**, like in an online shop. Each saved book keeps its **title, cover picture and a direct buy link** (plus author, the price when you added it, and the date). It isn't a notes app: every entry is a real book chosen from the shop's results, and the server enforces that.

- Sign in with **email + password**. Creating an account is instant, with no confirmation email
- **Search** Ozone.bg → **Add** → it's in your list
- **Drag** to set your order, mark **Bought** (it moves to a "Bought" section), **Remove** (with Undo)
- **Bulgarian / English** switch
- **Installable** on a phone ("Add to Home Screen") with dark mode

**Live:** https://hristowork14-alt.github.io/Hristo/ (GitHub Pages, free)

> The older Netlify copy (https://my-book-wishlist.netlify.app) still uses email links and can't be updated until Netlify credits are available again. Use the GitHub Pages address.

---

## Contents

1. [How it works](#1-how-it-works)
2. [Why only Ozone.bg](#2-why-only-ozonebg)
3. [What's already set up](#3-whats-already-set-up)
4. [Hosting (GitHub Pages)](#4-hosting-github-pages)
5. [Accounts and sign-in](#5-accounts-and-sign-in)
6. [Run it on your computer](#6-run-it-on-your-computer)
7. [Updating the server functions](#7-updating-the-server-functions)
8. [If search stops working](#8-if-search-stops-working)
9. [What has been verified](#9-what-has-been-verified)
10. [Project structure](#10-project-structure)
11. [Known limitations](#11-known-limitations)

---

## 1. How it works

```
Browser (React PWA)                  Supabase project "daily-habits"
───────────────────                  ────────────────────────────────
type "Дюн" ──GET /functions/v1/search──▶ Edge Function "search"
                                        ├ checks you're signed in
                                        ├ asks Ozone's product search (Algolia), books only
                                        └ signs every result (HMAC)
results ◀─────────────────────────────────┘
click Add ──POST /functions/v1/add-book─▶ Edge Function "add-book"
                                        ├ checks you're signed in
                                        ├ checks the signature → it's an unchanged search result
                                        └ saves it to wishlist_books
your list ◀──Supabase (Row Level Security)──▶ table wishlist_books
reorder / bought / remove ──────────────────▶ (only your own rows; only position & bought date)
```

**Why the signing?** The browser is never allowed to insert rows. The database grants it no INSERT permission at all. A book can only be added through `add-book`, which accepts only a result the `search` function produced, unchanged. So you can't save a made-up title or swap in another link, and every entry is a real book from the shop.

The signing key is derived on the server from the project's own service key, so there's no extra secret to set up.

---

## 2. Why only Ozone.bg

Libristo, Ciela and Orange Center were also considered. All three put their sites behind a Cloudflare bot check ("Just a moment…") that blocks any automated search. The app doesn't try to get around that. Ozone.bg's search uses a public search service (Algolia) that its own web page also uses, and that's what this app queries.

To add another shop later, the shop would need to offer a product feed or an affiliate/partner API. The code is ready for more shops (`shared/shops/`).

---

## 3. What's already set up

These parts are already live in your Supabase project **daily-habits** (`ecuvycfkrehusdekkggr`):

| Part                     | Status                                                                    |
| ------------------------ | ------------------------------------------------------------------------- |
| Table `wishlist_books`   | Created, with Row Level Security (migration `book_wishlist_init`)         |
| Edge Function `search`   | Deployed                                                                  |
| Edge Function `add-book` | Deployed                                                                  |
| Edge Function `sign-up`  | Deployed                                                                  |
| Secrets                  | None needed (the functions use the key Supabase gives them automatically) |

The wishlist shares the project with daily-habits. That means **the same user accounts**: an email + password registered in one app works in the other. The daily-habits tables are untouched.

---

## 4. Hosting (GitHub Pages)

The app is published at **https://hristowork14-alt.github.io/Hristo/** by the workflow `.github/workflows/book-wishlist-pages.yml`.

- **Updates are automatic:** every push to `main` that changes `book-wishlist/` runs the tests, builds the app and publishes it. You can also run it by hand: GitHub → **Actions** → **Book Wishlist → GitHub Pages** → **Run workflow**.
- **One-time setup** (already needed once): GitHub → repo **Hristo** → **Settings → Pages** → **Source: GitHub Actions**.
- The two Supabase values in the workflow are public (they end up in the browser anyway); Row Level Security protects the data. No secrets are stored in GitHub.
- Pages serves the app under `/Hristo/`. The build gets that from `VITE_BASE=/Hristo/`, and a copy of `index.html` as `404.html` makes deep links such as `/Hristo/search` work.

**Netlify:** the project **my-book-wishlist** (https://my-book-wishlist.netlify.app) holds an older version with email-link sign-in. It can't be updated while the Netlify account's credits are used up. To update it later, ask Claude to "deploy the book wishlist to Netlify", or from `book-wishlist/` run `npx netlify-cli deploy --build --prod --site my-book-wishlist`. Its build settings come from `book-wishlist/netlify.toml`, and its env vars (the same two public values) are already set.

---

## 5. Accounts and sign-in

- **Create account:** email + password (8–72 characters). The `sign-up` Edge Function creates the account **already confirmed** through Supabase's admin API, so no email is sent and you're signed in straight away. At most 10 sign-ups per hour from one internet address.
- **Sign in:** email + password (Supabase's normal password sign-in).
- **Why a function instead of a Supabase setting:** "Confirm email" is a setting for the whole Supabase project, which the habit tracker also uses. Leaving it alone keeps the habit tracker's sign-up unchanged.
- **Forgotten password:** there's no reset button, because resetting by email needs an email link. Ask Claude to set a new password for your account (it's done directly in the Supabase database), or delete the user in Supabase → **Authentication → Users** (this also deletes their wishlist) and sign up again.
- No email links are used anywhere, so the Supabase **Redirect URLs** setting doesn't matter for this app.

---

## 6. Run it on your computer

Needs Node.js 22 (https://nodejs.org, "LTS").

```bash
cd book-wishlist
npm install
cp .env.example .env
npm run dev
```

Open http://localhost:5173. The app uses the live Supabase functions, so search and adding work straight away.

Other commands: `npm test` · `npm run typecheck` · `npm run lint` · `npm run build` · `npm run check:ozone` (searches the real Ozone to check it still works).

---

## 7. Updating the server functions

The functions' source is in `server/` and `shared/`. `npm run build:functions` bundles each function into a single file in `supabase/functions/<name>/index.ts`, which is what gets deployed. Don't edit those generated files by hand. To deploy after a change:

```bash
npm run build:functions
npx supabase login
npx supabase functions deploy search add-book sign-up --project-ref ecuvycfkrehusdekkggr --no-verify-jwt
```

(`--no-verify-jwt` is intentional. `search` and `add-book` check the user's sign-in themselves, `sign-up` is used before anyone is signed in, and the browser's CORS pre-check must be allowed through.)

---

## 8. If search stops working

When Ozone is unreachable, the app shows "Ozone.bg isn't responding right now." To check which part is broken, run `npm run check:ozone` on your computer:

- **It fails with HTTP 401/403 from Algolia:** Ozone has changed its public search key.
  1. Open https://www.ozone.bg/catalogsearch/result/?q=kniga in a browser → **View page source** → search for `applicationId`.
  2. Copy `applicationId`, `indexName` and the `apiKey` whose text decodes to something containing `visibility_search` (it's usually the longer one) into `DEFAULT_OZONE_CONFIG` in `shared/shops/ozone.ts`.
  3. Redeploy as in section 7.

  Instead of a code change, you can set them as Edge Function secrets in Supabase (**Edge Functions → Secrets**): `OZONE_ALGOLIA_APP_ID`, `OZONE_ALGOLIA_INDEX`, `OZONE_ALGOLIA_KEY`.

- **It returns results but they look wrong** (e.g. not books): Ozone may have renamed its categories. See `BOOKS_CATEGORY` in `shared/shops/ozone.ts`.

Why the key is built in: Ozone's website refuses requests from cloud servers (which is where Supabase functions run), but its search service doesn't. So the function can't read the key from Ozone's page every time and keeps a copy instead.

---

## 9. What has been verified

| Check                                                                                                                                                                                                                                                                                                          | Result                                           |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| `npm test`: 38 unit tests (Ozone parsing on real saved responses, signing/tampering/expiry, both functions, database calls)                                                                                                                                                                                    | ✅                                               |
| `npm run typecheck`, `npm run lint` (0 errors), `npm run build`                                                                                                                                                                                                                                                | ✅                                               |
| Live Ozone search for "Дюн", "Harry Potter", "Малкият принц": real books, every buy link opens the product page, every cover is an image                                                                                                                                                                       | ✅                                               |
| Row Level Security: user B can't see, change or delete user A's books; the browser can't insert; can't edit a title; anonymous can't read                                                                                                                                                                      | ✅                                               |
| Deployed functions: CORS pre-check 204, no/invalid sign-in 401, search returns signed results (~1 s), add saves, duplicate 409                                                                                                                                                                                 | ✅                                               |
| Forged add (changed title or link) → `not_a_search_result`; free text → rejected; direct database insert → permission denied                                                                                                                                                                                   | ✅                                               |
| Browser walkthrough on a phone and on desktop, Bulgarian and English, light and dark: search → add → reorder → bought → back → remove → undo                                                                                                                                                                   | ✅                                               |
| No horizontal scrolling at phone width; no console errors                                                                                                                                                                                                                                                      | ✅                                               |
| Production build: service worker registers, manifest has 192/512/maskable icons                                                                                                                                                                                                                                | ✅                                               |
| Earlier Netlify copy https://my-book-wishlist.netlify.app: pages, deep links, security headers, PWA manifest + service worker; full flow in a phone browser (search → add 2 → reorder → bought → back → remove → undo) with no console errors                                                                  | ✅                                               |
| Password sign-in: `sign-up` function live (new account 201, duplicate 409, short password 400, CORS 204); account created already confirmed with **no email sent**; then password sign-in works                                                                                                                | ✅                                               |
| Browser walkthrough of the GitHub Pages build (`/Hristo/` path): wrong password → message; mismatched passwords → message; create account → signed in; deep link to search; add a book; sign out → sign in → book still there; duplicate account → "Sign in instead"; Bulgarian and English; no console errors | ✅                                               |
| The GitHub Pages site itself, after the first workflow run                                                                                                                                                                                                                                                     | ⏳ needs the one-time Pages setting in section 4 |

The tests used a temporary account, which was deleted afterwards along with its books.

---

## 10. Project structure

```
book-wishlist/
├── src/                       React app
│   ├── pages/                 LoginPage, SearchPage, WishlistPage
│   ├── components/            Layout, Cover, LanguageSwitch
│   ├── lib/                   supabase, auth (email + password), api (functions), wishlist (state + reorder)
│   └── i18n/                  all on-screen text in Bulgarian and English (messages.ts)
├── shared/                    used by the server functions (and types by the app)
│   ├── shops/ozone.ts         Ozone search, validation of links and covers
│   └── signing.ts             signs search results / checks them on add
├── server/                    function code: handlers, Supabase access, Edge entry points
├── supabase/
│   ├── migrations/            0001_book_wishlist.sql (table + Row Level Security)
│   └── functions/             GENERATED bundles that get deployed (see section 7)
├── tests/                     unit tests + saved real Ozone responses
├── scripts/                   build-functions.mjs, ozone.live.test.ts (npm run check:ozone)
└── public/                    app icons
```

---

## 11. Known limitations

- **One shop.** See section 2.
- **Ozone can change its site or key.** Search then says Ozone isn't responding until it's updated (section 8). Saved books keep working; their buy links are normal Ozone product pages.
- **Prices are saved when you add a book** and aren't updated afterwards. The list shows "price when added".
- **The search limit** (60 searches per user per hour) is counted per server instance, so it's a soft limit.
- **Shared with daily-habits:** same accounts (email + password). Deleting a user in Supabase also deletes their wishlist.
- **Remove + Undo:** a book is deleted about 5 seconds after you press Remove. If you close the app within those seconds, it stays in the list.
