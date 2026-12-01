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
    <a href="mailto:${esc(site.contact.email)}">${esc(site.contact.email)}</a>
  </div>
</footer>
</body>
</html>
`;
}

// ---------- pieces ----------

function contactLinks() {
  const c = site.contact;
  const items = [
    { href: `mailto:${c.email}`, label: 'Email', value: c.email, icon: 'mail' },
    c.linkedin && { href: c.linkedin, label: 'LinkedIn', value: 'Hristo Petkov', icon: 'linkedin', ext: true },
    c.upwork && { href: c.upwork, label: 'Upwork', value: 'Hire me on Upwork', icon: 'briefcase', ext: true },
  ].filter(Boolean);
  return `<ul class="contact-list">
${items
  .map(
    (i) => `  <li><a class="contact-item" href="${esc(i.href)}"${i.ext ? ' target="_blank" rel="noopener noreferrer"' : ''}>
    ${icon(i.icon)}
    <span class="contact-label">${esc(i.label)}</span>
    <span class="contact-value">${esc(i.value)}</span>
  </a></li>`,
  )
  .join('\n')}
</ul>`;
}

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
    ${icon('arrowRight', 'icon card-arrow')}
  </a>
</li>`;
}

function visual(p) {
  if (p.image) {
    return `<figure class="visual"><img src="${esc(p.image)}" alt="Screenshot of ${esc(p.title)}" loading="lazy"></figure>`;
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
        <a class="btn" href="mailto:${esc(site.contact.email)}">${icon('mail')} Email me</a>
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
    </div>
    ${contactLinks()}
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
    : `<span class="btn btn-disabled" aria-disabled="true">Live link coming soon</span>`;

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
      <a class="btn" href="mailto:${esc(site.contact.email)}?subject=${encodeURIComponent(`About ${p.title}`)}">${icon('mail')} Ask me about it</a>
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

// ---------- write ----------

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(join(root, 'assets'), join(out, 'assets'), { recursive: true });

const write = (rel, html) => {
  const file = join(out, rel);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html);
};

write('index.html', homePage());
write('404.html', notFoundPage());
projects.forEach((p, i) => write(`projects/${p.slug}/index.html`, projectPage(p, i)));

console.log(`Built ${projects.length + 2} pages into dist/`);
