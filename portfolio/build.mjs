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

const host = (url) => {
  try {
    return new URL(url).host;
  } catch {
    return '';
  }
};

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
  table: '<path d="M12 3v18"/><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M3 15h18"/>',
  sparkles:
    '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/><path d="M20 3v4"/><path d="M22 5h-4"/><path d="M4 17v2"/><path d="M5 18H3"/>',
  userCheck:
    '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><polyline points="16 11 18 13 22 9"/>',
  send: '<path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"/><path d="m21.854 2.147-10.94 10.939"/>',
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
<meta name="theme-color" content="#05061a">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(pageTitle)}">
<meta property="og:description" content="${esc(description)}">
${canonical ? `<meta property="og:url" content="${esc(canonical)}">\n<link rel="canonical" href="${esc(canonical)}">` : ''}
<link rel="icon" type="image/svg+xml" href="/assets/favicon.svg">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@500;700&family=Sora:wght@600;700;800&display=swap">
<link rel="stylesheet" href="/assets/styles.css">
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="site-header">
  <div class="wrap">
    <div class="header-inner">
      <a class="brand" href="/"><span class="brand-mark" aria-hidden="true"></span>${esc(site.name)}</a>
      <nav aria-label="Main">
        <a class="nav-link nav-md" href="/#services">Services</a>
        <a class="nav-link nav-sm" href="/#projects">Projects</a>
        <a class="btn btn-white btn-sm" href="/#contact">Contact me</a>
      </nav>
    </div>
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
    <span class="contact-icon">${icon('mail')}</span>
    <span class="contact-label">Email</span>
    <span class="contact-value">${esc(c.email)}<span class="copy-hint" aria-live="polite">Click to copy</span></span>
  </button></li>
${links
  .map(
    (i) => `  <li><a class="contact-item" href="${esc(i.href)}" target="_blank" rel="noopener noreferrer">
    <span class="contact-icon">${icon(i.icon)}</span>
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
  <button class="btn btn-white" type="submit">Send message ${icon('arrowRight')}</button>
</form>`;
}

// Copy button, form redirect, "Ask me about it" prefill, and the 3D tilt. Tilt only runs for
// a mouse/trackpad and never when the visitor asked for reduced motion.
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
(function () {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  var track = function (el, cb) {
    var raf = 0;
    el.addEventListener('pointermove', function (e) {
      var r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(function () { cb(x, y); });
    });
    el.addEventListener('pointerleave', function () { cancelAnimationFrame(raf); cb(0.5, 0.5, true); });
  };
  document.querySelectorAll('[data-tilt]').forEach(function (el) {
    var max = parseFloat(el.dataset.tilt) || 6;
    track(el, function (x, y, out) {
      el.style.setProperty('--ry', ((x - 0.5) * max * 2).toFixed(2) + 'deg');
      el.style.setProperty('--rx', ((0.5 - y) * max * 2).toFixed(2) + 'deg');
      if (!out) { el.style.setProperty('--mx', (x * 100).toFixed(1) + '%'); el.style.setProperty('--my', (y * 100).toFixed(1) + '%'); }
    });
  });
  var hero = document.querySelector('.hero'), stage = document.querySelector('[data-parallax]');
  if (hero && stage) track(hero, function (x, y) {
    stage.style.setProperty('--px', ((x - 0.5) * 2).toFixed(3));
    stage.style.setProperty('--py', ((y - 0.5) * 2).toFixed(3));
  });
})();
</script>`;

// A browser-window frame around a screenshot or diagram. `alt` is empty on cards, where the
// title next to it already names the project.
function screen(p, alt = '') {
  const media = p.image
    ? `<img src="${esc(p.image)}" alt="${esc(alt)}" loading="lazy" width="1600" height="1000"${p.image.endsWith('.svg') ? ' class="contain"' : ''}>`
    : `<span class="screen-empty"><span class="icon-tile icon-tile-lg">${icon(p.icon)}</span></span>`;
  return `<span class="screen">
      <span class="screen-bar"><i></i><i></i><i></i>${p.liveUrl ? `<span class="screen-url">${esc(host(p.liveUrl))}</span>` : ''}</span>
      <span class="screen-media">${media}</span>
    </span>`;
}

const statusPill = (p) => `<span class="pill${p.liveUrl ? ' pill-live' : ''}">${esc(p.status)}</span>`;

function projectCard(p, i) {
  const featured = i === 0;
  return `<li class="pcard${featured ? ' pcard-featured' : ''}">
  <a class="pcard-link glass" href="/projects/${p.slug}/" data-tilt="5">
    <span class="pcard-screen">${screen(p)}</span>
    <span class="pcard-body">
      <span class="pcard-top"><span class="folio">${pad(i + 1)}</span>${featured ? '<span class="pill pill-feature">Featured</span>' : ''}${statusPill(p)}</span>
      <span class="pcard-title">${esc(p.title)}</span>
      ${p.subtitle ? `<span class="pcard-sub">${esc(p.subtitle)}</span>` : ''}
      <span class="pcard-hook">${esc(p.hook)}</span>
      <span class="pcard-meta">
        ${p.tag ? `<span class="tag">${esc(p.tag)}</span>` : '<span></span>'}
        <span class="more">View project ${icon('arrowRight')}</span>
      </span>
    </span>
  </a>
</li>`;
}

// The hero's 3D scene: the real steps of the n8n LinkedIn Post Generator, as glass nodes
// floating in perspective, joined by a glowing tube with light running along it.
function heroScene() {
  const lp = projects.find((p) => p.slug === 'linkedin-post-generator');
  const nodes = [
    { cls: 'n1', icon: 'table', title: 'New topic', sub: 'Row added in Google Sheets' },
    { cls: 'n2 node-ai', icon: 'sparkles', title: 'Gemini writes the post', sub: 'Hook, short lines, hashtags' },
    { cls: 'n3', icon: 'userCheck', title: 'You approve it', sub: 'Status set to Approved' },
    { cls: 'n4', icon: 'send', title: 'Marked as posted', sub: 'Confirmation email sent' },
  ];
  const d =
    'M-30 30 C40 30 90 56 143 56 C280 56 300 156 411 156 C575 156 330 286 167 286 C5 286 270 406 413 406 C500 406 560 430 600 450';
  return `<div class="scene-wrap">
    <div class="scene" aria-hidden="true">
      <div class="scene-glow"></div>
      <div class="stage" data-parallax>
        <svg class="flow" viewBox="0 0 560 480" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="tube" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stop-color="#c4b5fd"/><stop offset=".45" stop-color="#8b5cf6"/><stop offset=".75" stop-color="#3b82f6"/><stop offset="1" stop-color="#22d3ee"/>
            </linearGradient>
            <filter id="tube-blur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="9"/></filter>
          </defs>
          <path class="tube-glow" d="${d}" filter="url(#tube-blur)"/>
          <path class="tube" d="${d}"/>
          <path class="tube-core" d="${d}"/>
          <path class="tube-pulse" d="${d}" pathLength="1000"/>
        </svg>
${nodes
  .map(
    (n, i) => `        <div class="node ${n.cls}">
          <span class="icon-tile">${icon(n.icon)}</span>
          <span class="node-text"><strong>${esc(n.title)}</strong><small>${esc(n.sub)}</small></span>
          <span class="node-step">${pad(i + 1)}</span>
        </div>`,
  )
  .join('\n')}
      </div>
    </div>
    ${lp ? `<a class="scene-caption" href="/projects/${lp.slug}/">My n8n ${esc(lp.title)}, step by step ${icon('arrowRight')}</a>` : ''}
  </div>`;
}

// ---------- pages ----------

function homePage() {
  const h = site.headline;
  const live = projects.filter((p) => p.liveUrl).length;
  const stats = [
    { value: projects.length, label: 'Projects built' },
    { value: live, label: 'Live apps' },
    { value: '100%', label: 'Built with AI tools' },
  ];

  const body = `
<section class="hero">
  <div class="wrap hero-grid">
    <div class="hero-copy">
      <p class="eyebrow"><span class="eyebrow-dot" aria-hidden="true"></span>${esc(site.name)} · ${esc(site.role)}</p>
      <h1 class="display">${esc(h.before)} <span class="grad">${esc(h.highlight)}</span> ${esc(h.after)}</h1>
      <p class="lede">${esc(site.intro)}</p>
      <div class="actions">
        <a class="btn btn-white" href="#projects">See my projects ${icon('arrowRight')}</a>
        <a class="btn" href="#contact">${icon('mail')} Contact me</a>
      </div>
      <dl class="stats">
${stats.map((s) => `        <div><dt>${esc(s.label)}</dt><dd>${esc(s.value)}</dd></div>`).join('\n')}
      </dl>
    </div>
    ${heroScene()}
  </div>
</section>

<section class="built" aria-labelledby="built-title">
  <div class="wrap">
    <h2 id="built-title" class="built-label">Built with</h2>
    <ul class="logo-row">
${site.tools.map((t) => `      <li${t.primary ? ' class="primary"' : ''} title="${esc(t.use)}">${esc(t.name)}</li>`).join('\n')}
    </ul>
  </div>
</section>

<section id="services" class="light-band">
  <div class="wrap">
    <h2 class="section-title">What I can build <span class="grad grad-deep">for you</span></h2>
    <ul class="services">
${site.services
  .map(
    (s) => `      <li class="service${s.primary ? ' service-primary' : ''}" data-tilt="6">
        <span class="icon-tile">${icon(s.icon)}</span>
        ${s.primary ? '<span class="badge">Primary focus</span>' : ''}
        <h3>${esc(s.title)}</h3>
        <p>${esc(s.text)}</p>
      </li>`,
  )
  .join('\n')}
    </ul>
  </div>
</section>

<section id="projects" class="section">
  <div class="wrap">
    <div class="section-head">
      <h2 class="section-title">Projects</h2>
      <p class="lede">${projects.length} things I've built with AI tools. Open one for the full story and the live link.</p>
    </div>
    <ol class="project-grid">
${projects.map(projectCard).join('\n')}
    </ol>
  </div>
</section>

<section id="contact" class="section">
  <div class="wrap">
    <div class="contact-panel glass">
      <div class="contact-glow" aria-hidden="true"></div>
      <div class="contact-grid">
        <div>
          <h2 class="section-title">Let's work <span class="grad">together</span></h2>
          <p class="lede">Have an agent, tool or automation in mind? Send me a short description of what you need and I'll get back to you.</p>
          ${contactLinks()}
        </div>
        ${contactForm()}
      </div>
    </div>
  </div>
</section>`;

  return layout({ title: null, description: site.description, path: '/', body });
}

function projectPage(p, i) {
  const prev = projects[i - 1];
  const next = projects[i + 1];
  const block = (label, content, wide = false) =>
    content ? `<section class="block glass${wide ? ' block-wide' : ''}"><h2>${label}</h2>${content}</section>` : '';

  const liveLink = p.liveUrl
    ? `<a class="btn btn-white" href="${esc(p.liveUrl)}" target="_blank" rel="noopener noreferrer">Open live project ${icon('externalLink')}</a>`
    : `<span class="btn btn-disabled" aria-disabled="true">${esc(p.liveNote || 'Live link coming soon')}</span>`;

  const body = `
<article class="project">
  <div class="wrap">
    <a class="back" href="/#projects">${icon('arrowLeft')} All projects</a>
    <header class="project-head">
      <span class="folio-lg" aria-hidden="true">${pad(i + 1)}</span>
      <div>
        <p class="eyebrow">Project ${pad(i + 1)} of ${pad(projects.length)}</p>
        <h1>${esc(p.title)}</h1>
        ${p.subtitle ? `<p class="subtitle">${esc(p.subtitle)}</p>` : ''}
        <p class="project-hook">${esc(p.hook)}</p>
        <div class="head-meta">
          ${statusPill(p)}
          ${p.tag ? `<span class="tag">${esc(p.tag)}</span>` : ''}
        </div>
      </div>
    </header>

    <figure class="frame-stage">
      <div class="frame" data-tilt="4">${screen(p, p.image ? p.imageAlt || `Screenshot of ${p.title}` : '')}</div>
      ${p.image ? '' : '<figcaption class="frame-note">Screenshot coming soon</figcaption>'}
    </figure>

    <div class="blocks">
      ${block('Problem', `<p>${esc(p.problem)}</p>`)}
      ${block(
        'Result & status',
        `<p><strong>${esc(p.status)}.</strong>${p.result ? ` ${esc(p.result)}` : ''}</p>${p.note ? `<p class="muted">${esc(p.note)}</p>` : ''}`,
      )}
      ${block('What I built', `<p>${esc(p.built)}</p>`, true)}
      ${block('Tools used', p.tools.length ? `<ul class="tool-strip">${p.tools.map((t) => `<li class="tag">${esc(t)}</li>`).join('')}</ul>` : '', true)}
    </div>

    <div class="actions">${liveLink}
      <a class="btn" href="/?about=${encodeURIComponent(p.title)}#contact">${icon('mail')} Ask me about it</a>
    </div>

    <nav class="pager" aria-label="More projects">
      ${prev ? `<a class="glass" href="/projects/${prev.slug}/"><span class="pager-label">Previous</span><span class="pager-title">${icon('arrowLeft')} ${esc(prev.title)}</span></a>` : '<span></span>'}
      ${next ? `<a class="glass pager-next" href="/projects/${next.slug}/"><span class="pager-label">Next</span><span class="pager-title">${esc(next.title)} ${icon('arrowRight')}</span></a>` : '<span></span>'}
    </nav>
  </div>
</article>`;

  return layout({ title: p.title, description: `${p.title}: ${p.hook}`, path: `/projects/${p.slug}/`, body });
}

function simplePage({ eyebrow, title, lede, cta, href }) {
  return `
<section class="section">
  <div class="wrap narrow">
    <div class="simple glass">
      <p class="eyebrow">${esc(eyebrow)}</p>
      <h1>${esc(title)}</h1>
      <p class="lede">${esc(lede)}</p>
      <div class="actions"><a class="btn btn-white" href="${href}">${esc(cta)} ${icon('arrowRight')}</a></div>
    </div>
  </div>
</section>`;
}

function notFoundPage() {
  const body = simplePage({
    eyebrow: '404',
    title: 'Page not found',
    lede: "This page doesn't exist. It may have moved.",
    cta: 'Go to the home page',
    href: '/',
  });
  return layout({ title: 'Page not found', description: site.description, path: '/404', body });
}

function thanksPage() {
  const body = simplePage({
    eyebrow: 'Message sent',
    title: 'Thanks — I got your message',
    lede: "I'll reply to the email address you gave, usually within a day.",
    cta: 'Back to my projects',
    href: '/#projects',
  });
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
