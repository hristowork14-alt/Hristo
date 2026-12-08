# Novellum — the store

A premium online store for AI-written ebooks (PDF). Single books, bundles and a monthly membership, a free sample reader, watermarked downloads, reviews from verified buyers only, and an admin panel.

## Open it

**Live link: https://novellum-store.vercel.app** — nothing to install. It opens in any browser, on a computer or a phone.

- It runs in **test mode**: checkout opens a fake payment page with a "Pay $… (test)" button. No card is needed and no money moves.
- **Become an admin:** create an account on the site, then ask for that email to be made admin (or run `npm run make-admin -- you@example.com` from this folder). Then open `/admin`.
- Hosting is on **Vercel's free Hobby plan**, which is for non-commercial use. Before taking real payments, move to Vercel Pro (or another host) and switch to real Stripe.

---

## Run it on a computer (optional, for developers)

You need **Node.js** (the "LTS" version from [nodejs.org](https://nodejs.org)). The data lives in the hosted Neon database, so there is no local database to start.

1. Copy `.env.example` to `.env.local` and fill in the Neon values (Neon console → the project → Connect, Auth, Data API and Storage).
2. `npm run setup` — installs everything, creates the tables if needed and loads the 8 sample books.
3. `npm run dev`, then open **http://localhost:3000**.

---

## Trying a purchase without a payment account

Out of the box the store uses a **payment simulator** (`PAYMENTS_PROVIDER=simulator` in `.env.local`). Checkout opens a fake payment page with a "Pay $… (test)" button. No card and no Stripe account are needed. It works on `localhost`, and on a hosted preview only when `ALLOW_PAYMENT_SIMULATOR=true` is set. Never set that on a live shop.

The simulator imitates exactly what Stripe does:

1. **Checkout.** The store creates a checkout session and sends the buyer to the payment page.
2. **Webhook.** When the payment succeeds, the payment company calls a private address on our site (`/api/webhooks/stripe`) with a signed message: "order X is paid". A *webhook* is just that: a message from the payment company's server to ours. It doesn't come through the buyer's browser, so it can't be faked by the buyer.
3. **Fulfilment.** Our server checks the signature, records the order, unlocks the books in My Library and sends the receipt email.

The simulator signs its messages with the same method Stripe uses, so the real webhook code path is exercised.

On `/dev/subscription` (test mode only) you can cancel, resume or end a test membership to see what members experience.

**Emails.** Without a Resend key, emails (receipts, "book ready", membership started or cancelled, contact form) are saved as files in the `.outbox` folder on a computer. On the hosted site they are skipped and only logged. Contact messages are always saved in the database and shown in the admin panel.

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
- **Neon** (free plan) provides:
  - the Postgres database (`db/schema.sql`). Only our server can read or write it: it signs a short-lived token for each request, and the database refuses every other caller. Rules such as "only buyers can review" are enforced inside the database too;
  - login with **Neon Auth** (email and password, or Google);
  - file storage: covers are public, book PDFs and personal copies are private and only the server can read them.
- **Vercel** hosts the site.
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
| `npm run db:apply` | Create the database tables in an empty Neon database |
| `npm run seed` / `npm run seed:remove` | Add or remove the sample books |
| `npm run make-admin -- email [--remove]` | Give or take away admin rights |

Database dashboard: [console.neon.tech](https://console.neon.tech) → your Neon project.
