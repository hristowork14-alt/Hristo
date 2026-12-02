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
| Book Wishlist / Habit Tracker tools | `tag` and `tools` on those projects                      |
| Habit Tracker one-liner | `hook` on that project                                               |

Run `node build.mjs` again after editing (Netlify does this automatically on every push).

## Deploying to Netlify

1. In Netlify, choose **Add new site → Import an existing project** and pick this GitHub repo.
2. Set **Base directory** to `portfolio`. Netlify then reads `portfolio/netlify.toml`, which sets the build command (`node build.mjs`) and the publish folder (`dist`).
3. Deploy. The site is served at a free `*.netlify.app` address.
4. Later: **Domain management → Add a domain** to point `hristoportfolio.com` at it. No rebuild is needed.

### Contact form

The contact form uses Netlify Forms. Messages appear in the Netlify dashboard under **Forms → contact**. To get each one by email, go to **Project configuration → Notifications → Emails and webhooks → Form submission notifications → Add notification → Email notification**, choose the `contact` form, and enter your address.

The site uses no `mailto:` links on purpose. They only work when the visitor's device has a mail app set up, and otherwise open an account picker that goes nowhere. The email address is shown with a copy button instead.

The `netlify.toml` at the repo root belongs to ProfileFinder and is not used by this site.
