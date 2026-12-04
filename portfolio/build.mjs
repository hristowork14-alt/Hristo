// Builds the static site into ./dist. No dependencies: `node build.mjs`.
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { projects, site } from './content.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const out = join(root, 'dist');

const esc = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

const pad = (n) => String(n).padStart(2, '0');

// Lucide icons (ISC licence), inlined so the site needs no icon package.
const ICONS = {
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  calendarCheck:
    '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/><path d="m9 16 2 2 4-4"/>',
  workflow:
    '<rect width="8" height="8" x="3" y="3" rx="2"/><path d="M7 11v4a2 2 0 0 0 2 2h4"/><rect width="8" height="8" x="13" y="13" rx="2"/>',
  bookOpen:
    '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
  circleCheck: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
  bot: '<path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2"/><path d="M20 14h2"/><path d="M15 13v2"/><path d="M9 13v2"/>',
  listChecks:
    '<path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/><path d="M13 6h8"/><path d="M13 12h8"/><path d="M13 18h8"/>',
  arrowRight: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  arrowLeft: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
  mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  linkedin:
    '<path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"/><rect width="4" height="12" x="2" y="9"/><circle cx="4" cy="4" r="2"/>',
  briefcase:
    '<path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/><rect width="20" height="14" x="2" y="6" rx="2"/>',
  externalLink:
    '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
};

const icon = (name, cls = 'icon') =>
  `<svg class="${cls}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;

// ---------- shared layout ----------

function layout({ title, description, path, body }) {
  const pageTitle = title ? `${title} — ${site.name}` : `${site.name} — ${site.role}`;
  const canonical = site.url ? `${site.url.replace(/\/$/, '')}${path}` : null;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(pageTitle)}</title>
<meta name="description" content="${esc(description)}">
<meta name="theme-color" content="#0a0a0f">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(pageTitle)}">
<meta property="og:description" content="${esc(description)}">
${canonical ? `<meta property="og:url" content="${esc(canonical)}">\n<link rel="canonical" href="${esc(canonical)}">` : ''}
<link rel="icon" type="image/svg+xml" href="/assets/favicon.svg">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500;700&display=swap">
<link rel="stylesheet" href="/assets/styles.css">
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="site-header">
  <div class="wrap header-inner">
    <a class="brand" href="/">${esc(site.name)}</a>
    <nav aria-label="Main">
      <a href="/#services">Services</a>
      <a href="/#projects">Projects</a>
      <a href="/#contact">Contact</a>
    </nav>
  </div>
</header>
<main id="main">
${body}
</main>
<footer class="site-footer">
  <div class="wrap footer-inner">
    <span>© ${new Date().getFullYear()} ${esc(site.name)}</span>
    <span>${esc(site.contact.email)}</span>
  </div>
</footer>
${SCRIPT}
</body>
</html>
`;
}

// ---------- pieces ----------

// Email is a copy button, not a mailto: link — mailto depends on the visitor having a
// mail app set up, and often just opens an account picker that goes nowhere.
function contactLinks() {
  const c = site.contact;
  const links = [
    c.linkedin && { href: c.linkedin, label: 'LinkedIn', value: 'View my profile', icon: 'linkedin' },
    c.upwork && { href: c.upwork, label: 'Upwork', value: 'Hire me on Upwork', icon: 'briefcase' },
  ].filter(Boolean);
  return `<ul class="contact-list">
  <li><button type="button" class="contact-item" data-copy="${esc(c.email)}">
    ${icon('mail')}
    <span class="contact-label">Email</span>
    <span class="contact-value">${esc(c.email)}<span class="copy-hint" aria-live="polite">Click to copy</span></span>
  </button></li>
${links
  .map(
    (i) => `  <li><a class="contact-item" href="${esc(i.href)}" target="_blank" rel="noopener noreferrer">
    ${icon(i.icon)}
    <span class="contact-label">${esc(i.label)}</span>
    <span class="contact-value">${esc(i.value)}</span>
  </a></li>`,
  )
  .join('\n')}
</ul>`;
}

// Web3Forms (web3forms.com) emails every submission to the address the access key was made
// for. The key is public by design. While it is not set, no form is shown (the email copy
// button still works). The redirect is set to this site's /thanks/ page by the script below.
function contactForm() {
  const key = site.contact.web3formsKey;
  if (!key) return '';
  return `<form class="contact-form" method="POST" action="https://api.web3forms.com/submit">
  <input type="hidden" name="access_key" value="${esc(key)}">
  <input type="hidden" name="subject" value="New message from your portfolio">
  <input type="hidden" name="from_name" value="Portfolio contact form">
  <input type="hidden" name="redirect" value="https://web3forms.com/success" data-redirect>
  <input type="checkbox" name="botcheck" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
  <div class="field-row">
    <label class="field"><span>Name</span><input name="name" autocomplete="name" required></label>
    <label class="field"><span>Email</span><input type="email" name="email" autocomplete="email" required></label>
  </div>
  <label class="field"><span>Message</span><textarea name="message" rows="5" required placeholder="What would you like to build?"></textarea></label>
  <button class="btn btn-primary" type="submit">Send message ${icon('arrowRight')}</button>
</form>`;
}

const SCRIPT = `<script>
document.querySelectorAll('[data-copy]').forEach(function (b) {
  b.addEventListener('click', function () {
    var hint = b.querySelector('.copy-hint');
    var done = function (t) { if (hint) { hint.textContent = t; setTimeout(function () { hint.textContent = 'Click to copy'; }, 2000); } };
    if (navigator.clipboard) navigator.clipboard.writeText(b.dataset.copy).then(function () { done('Copied'); }, function () { done('Select the address to copy it'); });
    else done('Select the address to copy it');
  });
});
var redirect = document.querySelector('[data-redirect]');
if (redirect) redirect.value = location.origin + '/thanks/';
var about = new URLSearchParams(location.search).get('about');
var msg = document.querySelector('.contact-form textarea');
if (about && msg && !msg.value) msg.value = "Hi Hristo, I'd like to ask about " + about + '. ';
</script>`;

function projectCard(p, i) {
  return `<li>
  <a class="project-card" href="/projects/${p.slug}/">
    <span class="folio" aria-hidden="true">${pad(i + 1)}</span>
    <span class="card-body">
      <span class="card-title">${icon(p.icon)}<span>${esc(p.title)}</span></span>
      <span class="card-hook">${esc(p.hook)}</span>
      <span class="card-meta">
        ${p.tag ? `<span class="tag">${esc(p.tag)}</span>` : ''}
        <span class="path">/projects/${esc(p.slug)}</span>
      </span>
    </span>
    ${
      p.image
        ? `<span class="card-thumb"><img src="${esc(p.image)}" alt="" loading="lazy" width="320" height="200"></span>`
        : `<span class="card-thumb card-thumb-empty" aria-hidden="true">${icon(p.icon)}</span>`
    }
    ${icon('arrowRight', 'icon card-arrow')}
  </a>
</li>`;
}

function visual(p) {
  if (p.image) {
    return `<figure class="visual"><img src="${esc(p.image)}" alt="${esc(p.imageAlt || `Screenshot of ${p.title}`)}" loading="lazy"></figure>`;
  }
  return `<figure class="visual visual-placeholder" aria-label="Screenshot coming soon">
  ${icon(p.icon, 'icon visual-icon')}
  <span class="visual-title">${esc(p.title)}</span>
  <span class="visual-note">Screenshot coming soon</span>
</figure>`;
}

// ---------- pages ----------

function homePage() {
  const toolRows = site.tools
    .map(
      (t) =>
        `<tr><th scope="row">${esc(t.name)}</th><td>${esc(t.use)}</td></tr>`,
    )
    .join('\n          ');

  const body = `
<section class="hero">
  <div class="wrap hero-grid">
    <div>
      <p class="eyebrow">${esc(site.role)}</p>
      <h1>${esc(site.name)}</h1>
      <p class="lede">${esc(site.intro)}</p>
      <div class="actions">
        <a class="btn btn-primary" href="#projects">See my projects ${icon('arrowRight')}</a>
        <a class="btn" href="#contact">${icon('mail')} Contact me</a>
      </div>
    </div>
    <div class="term" aria-label="Tools I build with">
      <div class="term-bar"><span></span><span></span><span></span><code>stack.txt</code></div>
      <table class="term-table">
        <tbody>
          ${toolRows}
        </tbody>
      </table>
    </div>
  </div>
</section>

<section id="services" class="section">
  <div class="wrap">
    <h2 class="section-title">What I can build for you</h2>
    <ul class="services">
${site.services
  .map(
    (s) => `      <li class="service${s.primary ? ' service-primary' : ''}">
        ${icon(s.icon)}
        <h3>${esc(s.title)}</h3>
        ${s.primary ? '<span class="badge">Primary focus</span>' : ''}
        <p>${esc(s.text)}</p>
      </li>`,
  )
  .join('\n')}
    </ul>
  </div>
</section>

<section id="projects" class="section">
  <div class="wrap">
    <h2 class="section-title">Projects</h2>
    <ol class="project-list">
${projects.map(projectCard).join('\n')}
    </ol>
  </div>
</section>

<section id="tools" class="section">
  <div class="wrap">
    <h2 class="section-title">Tools</h2>
    <ul class="tool-strip">
${site.tools.map((t) => `      <li class="tag${t.primary ? ' tag-primary' : ''}">${esc(t.name)}</li>`).join('\n')}
    </ul>
  </div>
</section>

<section id="contact" class="section section-contact">
  <div class="wrap contact-grid">
    <div>
      <h2 class="section-title">Let's work together</h2>
      <p class="lede">Have an agent, tool or automation in mind? Send me a short description of what you need and I'll get back to you.</p>
      ${contactLinks()}
    </div>
    ${contactForm()}
  </div>
</section>`;

  return layout({ title: null, description: site.description, path: '/', body });
}

function projectPage(p, i) {
  const prev = projects[i - 1];
  const next = projects[i + 1];
  const block = (label, content) =>
    content ? `<section class="block"><h2>${label}</h2>${content}</section>` : '';

  const liveLink = p.liveUrl
    ? `<a class="btn btn-primary" href="${esc(p.liveUrl)}" target="_blank" rel="noopener noreferrer">Open live project ${icon('externalLink')}</a>`
    : `<span class="btn btn-disabled" aria-disabled="true">${esc(p.liveNote || 'Live link coming soon')}</span>`;

  const body = `
<article class="project">
  <div class="wrap">
    <a class="back" href="/#projects">${icon('arrowLeft')} All projects</a>
    <header class="project-head">
      <span class="folio folio-lg" aria-hidden="true">${pad(i + 1)}</span>
      <div>
        <p class="eyebrow">Project ${pad(i + 1)} of ${pad(projects.length)}</p>
        <h1>${esc(p.title)}</h1>
        ${p.subtitle ? `<p class="subtitle">${esc(p.subtitle)}</p>` : ''}
        <div class="head-meta">
          <span class="status">${esc(p.status)}</span>
          ${p.tag ? `<span class="tag">${esc(p.tag)}</span>` : ''}
        </div>
      </div>
    </header>

    ${visual(p)}

    <div class="blocks">
      ${block('Problem', `<p>${esc(p.problem)}</p>`)}
      ${block('What I built', `<p>${esc(p.built)}</p>`)}
      ${block('Tools used', p.tools.length ? `<ul class="tool-strip">${p.tools.map((t) => `<li class="tag">${esc(t)}</li>`).join('')}</ul>` : '')}
      ${block(
        'Result & status',
        `<p><strong>${esc(p.status)}.</strong>${p.result ? ` ${esc(p.result)}` : ''}</p>${p.note ? `<p class="muted">${esc(p.note)}</p>` : ''}`,
      )}
    </div>

    <div class="actions">${liveLink}
      <a class="btn" href="/?about=${encodeURIComponent(p.title)}#contact">${icon('mail')} Ask me about it</a>
    </div>

    <nav class="pager" aria-label="More projects">
      ${prev ? `<a href="/projects/${prev.slug}/"><span>Previous</span>${icon('arrowLeft')} ${esc(prev.title)}</a>` : '<span></span>'}
      ${next ? `<a class="pager-next" href="/projects/${next.slug}/"><span>Next</span>${esc(next.title)} ${icon('arrowRight')}</a>` : '<span></span>'}
    </nav>
  </div>
</article>`;

  return layout({ title: p.title, description: `${p.title}: ${p.hook}`, path: `/projects/${p.slug}/`, body });
}

function notFoundPage() {
  const body = `
<section class="section">
  <div class="wrap narrow">
    <p class="eyebrow">404</p>
    <h1>Page not found</h1>
    <p class="lede">This page doesn't exist. It may have moved.</p>
    <div class="actions"><a class="btn btn-primary" href="/">Go to the home page ${icon('arrowRight')}</a></div>
  </div>
</section>`;
  return layout({ title: 'Page not found', description: site.description, path: '/404', body });
}

function thanksPage() {
  const body = `
<section class="section">
  <div class="wrap narrow">
    <p class="eyebrow">Message sent</p>
    <h1>Thanks — I got your message</h1>
    <p class="lede">I'll reply to the email address you gave, usually within a day.</p>
    <div class="actions"><a class="btn btn-primary" href="/#projects">Back to my projects ${icon('arrowRight')}</a></div>
  </div>
</section>`;
  return layout({ title: 'Message sent', description: site.description, path: '/thanks/', body });
}

// ---------- write ----------

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(join(root, 'assets'), join(out, 'assets'), { recursive: true });
// Cloudflare Pages reads security headers from _headers in the published folder.
cpSync(join(root, '_headers'), join(out, '_headers'));

const write = (rel, html) => {
  const file = join(out, rel);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html);
};

write('index.html', homePage());
write('404.html', notFoundPage());
write('thanks/index.html', thanksPage());
projects.forEach((p, i) => write(`projects/${p.slug}/index.html`, projectPage(p, i)));

console.log(`Built ${projects.length + 3} pages into dist/`);
