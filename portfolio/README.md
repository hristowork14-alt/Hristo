# Hristo Petkov — portfolio site

A static, dark-mode portfolio site: a home page plus one page per project. There is no framework and nothing to install. One small Node script turns `content.mjs` into plain HTML.

```
portfolio/
  content.mjs      ← ALL text, links and project details. Edit this.
  build.mjs        ← page templates; writes the site into dist/
  assets/          ← styles.css, favicon.svg (put screenshots here too)
  netlify.toml     ← Netlify build settings for this folder
```

## Preview locally

```bash
cd portfolio
node build.mjs                      # needs Node 22
python3 -m http.server 8000 -d dist # then open http://localhost:8000
```

## Filling in the TODOs

Every open item is marked `TODO` in `content.mjs`. While a field is `null` (or `[]`), the site hides it. It never shows a dead link or a broken image.

| What                    | Where in `content.mjs`                                               |
| ----------------------- | -------------------------------------------------------------------- |
| Live project URL        | `liveUrl: 'https://…'` on the project. The "Open live project" button appears. |
| Screenshot / GIF        | Put the file in `assets/projects/`, then set `image: '/assets/projects/name.png'` |
| Upwork profile          | `site.contact.upwork`                                                |
| Custom domain           | `site.url: 'https://hristoportfolio.com'` (used for link previews)  |
| Text on the disabled live-link button | `liveNote` (e.g. 'Private n8n workflow'); default "Live link coming soon" |
| Alt text for a diagram  | `imageAlt`; default "Screenshot of <title>"                           |

Run `node build.mjs` again after editing and redeploy (see below).

## Live site

**https://hristo-portfolio.hristowork14.workers.dev** — a Cloudflare Worker with every page and image embedded in the script:

```bash
cd portfolio
node build.mjs && node worker-bundle.mjs
npx wrangler deploy dist-worker/worker.mjs --name hristo-portfolio --compatibility-date 2025-01-01
```

The Pages route below works too from a normal computer. (Its asset upload was blocked from the cloud session that built the site.)

## Deploying to Cloudflare Pages

The site is hosted on Cloudflare Pages, so it uses none of the Netlify build credits.

```bash
cd portfolio
node build.mjs
CLOUDFLARE_ACCOUNT_ID=<account id> npx wrangler pages deploy dist --project-name hristo-portfolio --branch main
```

- The first time, create the project with `npx wrangler pages project create hristo-portfolio --production-branch main`.
- The API token needs these account permissions: **Cloudflare Pages: Edit**, **Workers Scripts: Edit** and **Account Settings: Read**.
- Security headers come from `_headers`, which the build copies into `dist/`. Cloudflare serves `404.html` for unknown pages.
- To use a custom domain later: Cloudflare dashboard → **Workers & Pages → hristo-portfolio → Custom domains**.

`netlify.toml` is still here in case the site ever goes back to Netlify. The `netlify.toml` at the repo root belongs to ProfileFinder and is not used by this site.

### Contact form

The form posts to [Web3Forms](https://web3forms.com), which emails every message to the address the access key was made for (free up to 250 messages a month). Put the key in `content.mjs` as `site.contact.web3formsKey`. It is public by design. While the key is `null`, the form is hidden and only the copy-email button is shown.

The site uses no `mailto:` links on purpose. They only work when the visitor's device has a mail app set up, and otherwise open an account picker that goes nowhere.
