# Novellum — the store

A premium online store for AI-written ebooks (PDF). Single books, bundles and a monthly membership, a free sample reader, watermarked downloads, reviews from verified buyers only, and an admin panel.

Everything here runs **on your own computer**. Nothing is deployed.

---

## Start it (3 steps)

You need two free programs installed once: **Node.js** (the "LTS" version from [nodejs.org](https://nodejs.org)) and **Docker Desktop** ([docker.com](https://www.docker.com/products/docker-desktop/)). Open Docker Desktop and leave it running.

Then, in a terminal, inside this `store` folder:

1. `npm run setup` — installs everything, starts the local database, writes the settings file and loads 8 sample books. The first run takes a few minutes.
2. `npm run dev` — starts the store.
3. Open **http://localhost:3000**.

To get into the admin panel, create an account on the site, then run:

```bash
npm run make-admin -- you@example.com
```

Then open **http://localhost:3000/admin**. To remove someone's admin rights, add `--remove` at the end.

Next time you only need `npm run dev` (with Docker Desktop open). To stop the local database: `npm run db:stop`.

---

## Trying a purchase without a payment account

Out of the box the store uses a **payment simulator** (`PAYMENTS_PROVIDER=simulator` in `.env.local`). Checkout opens a fake payment page with a "Pay $… (test)" button. No card and no Stripe account are needed, and it only works on `localhost`.

The simulator imitates exactly what Stripe does:

1. **Checkout.** The store creates a checkout session and sends the buyer to the payment page.
2. **Webhook.** When the payment succeeds, the payment company calls a private address on our site (`/api/webhooks/stripe`) with a signed message: "order X is paid". A *webhook* is just that: a message from the payment company's server to ours. It doesn't come through the buyer's browser, so it can't be faked by the buyer.
3. **Fulfilment.** Our server checks the signature, records the order, unlocks the books in My Library and sends the receipt email.

The simulator signs its messages with the same method Stripe uses, so the real webhook code path is exercised.

On `/dev/subscription` (local only) you can cancel, resume or end a test membership to see what members experience.

**Emails.** Without a Resend key, every email (receipts, "book ready", membership started or cancelled, contact form) is saved as a file in the `.outbox` folder instead of being sent.

### Switching to real Stripe test mode

Test mode is Stripe's sandbox: real Stripe pages, fake money, test cards such as `4242 4242 4242 4242`.

1. In `.env.local` set `PAYMENTS_PROVIDER=stripe` and paste your `sk_test_…` key into `STRIPE_SECRET_KEY`.
2. Install the [Stripe CLI](https://docs.stripe.com/stripe-cli), then run:

   ```bash
   stripe listen --forward-to localhost:3000/api/webhooks/stripe
   ```

   Keep it running. It forwards Stripe's webhooks to your computer and prints a `whsec_…` secret.
3. Paste that secret into `STRIPE_WEBHOOK_SECRET` and restart `npm run dev`.

Payments use **Stripe Managed Payments**: Stripe acts as the merchant of record and handles sales tax and VAT. All payment code is behind one module (`src/lib/payments/`), so the provider can be swapped without touching the rest of the store.

---

## Changing things

| What | Where |
| --- | --- |
| Store name, tagline, logo, contact and company details | `src/config/brand.ts` (one file; the whole site reads from it) |
| Books, bundles, discount codes, download limit, sample length, "New" period | Admin panel, `/admin` |
| Legal pages (terms, privacy, cookies, refunds, legal notice, copyright) | `src/content/legal.tsx` — every page is a draft with `[PLACEHOLDERS]` and must be reviewed by a lawyer before launch |
| About, FAQ, How our books are made | `src/app/about`, `src/app/faq`, `src/app/how-our-books-are-made` |
| Colours, fonts, dark and light themes | `src/app/globals.css` |

**Sample books.** The 8 sample books and 2 bundles are marked "Sample title" on the site. Remove them all with `npm run seed:remove` (or delete them one by one in the admin panel). Bring them back with `npm run seed`.

---

## How it fits together

- **Next.js 16** (App Router, TypeScript, Tailwind CSS 4). Pages are in `src/app`, building blocks in `src/components`.
- **Supabase** (`supabase/migrations`) provides:
  - the Postgres database, with row-level security so every person can only read their own orders, library and downloads;
  - login (email and password, or Google);
  - private file storage for book PDFs. Only the server can read the PDFs.
- **Downloads** (`src/lib/books/delivery.ts`):
  - every download is generated on request, with the buyer's email stamped on every page (pdf-lib);
  - the file is served through a private link that expires after 2 minutes;
  - each purchase allows 5 downloads by default (changeable in Settings);
  - purchases never expire, and members can download any book while their membership is active.
- **Samples** (`src/lib/books/samples.ts`): the first 10 pages (changeable) are cut from the PDF and shown in the on-site reader.
- **Motion**:
  - desktop gets the full 3D experience: React Three Fiber, GSAP ScrollTrigger, Framer Motion and Lenis;
  - phones and low-power devices get a lighter version;
  - people who turn on "reduce motion" in their system settings get a still version;
  - 3D is loaded only when it's about to come into view.

### Useful commands

| Command | What it does |
| --- | --- |
| `npm run setup` | First-time setup (safe to repeat) |
| `npm run dev` | Run the store at http://localhost:3000 |
| `npm run build` | Production build, as a check before deploying |
| `npm run lint` / `npm run typecheck` | Code checks |
| `npm run db:start` / `npm run db:stop` | Start or stop the local database |
| `npm run db:reset` | Wipe the local database and rebuild it (then run `npm run seed`) |
| `npm run seed` / `npm run seed:remove` | Add or remove the sample books |
| `npm run make-admin -- email [--remove]` | Give or take away admin rights |

Local database dashboard (while it's running): http://127.0.0.1:54323
