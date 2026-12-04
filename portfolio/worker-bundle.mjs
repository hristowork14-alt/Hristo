// Packs dist/ into one Cloudflare Worker script (dist-worker/worker.mjs) with every file embedded.
// Used because the static-asset upload API is not reachable from some environments; the site is small
// enough (~300 KB) to ship inside the script. Run `node build.mjs && node worker-bundle.mjs`, then
// deploy with: npx wrangler deploy dist-worker/worker.mjs --name hristo-portfolio --compatibility-date 2025-01-01
import { readdirSync, readFileSync, statSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, extname } from 'node:path';

const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.json': 'application/json',
};
const files = {};
(function walk(dir, rel) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name), path = `${rel}/${name}`;
    if (statSync(full).isDirectory()) walk(full, path);
    else if (path !== '/_headers')
      files[path] = [types[extname(name)] || 'application/octet-stream', readFileSync(full).toString('base64')];
  }
})('dist', '');

const js = `const FILES = ${JSON.stringify(files)};
const SEC = {'X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin','Permissions-Policy':'camera=(), microphone=(), geolocation=()'};
const bin = {};
function get(p){ const f = FILES[p]; if(!f) return null; if(!bin[p]) bin[p] = Uint8Array.from(atob(f[1]), c => c.charCodeAt(0)); return [f[0], bin[p]]; }
export default { async fetch(req) {
  const url = new URL(req.url); let p = decodeURIComponent(url.pathname);
  if (p.endsWith('/')) p += 'index.html';
  let f = get(p), status = 200;
  if (!f && !p.split('/').pop().includes('.') && get(p + '/index.html')) return Response.redirect(url.origin + url.pathname + '/' + url.search, 301);
  if (!f) { f = get('/404.html'); status = 404; }
  const h = new Headers(SEC); h.set('Content-Type', f[0]);
  h.set('Cache-Control', p.startsWith('/assets/') ? 'public, max-age=3600' : 'public, max-age=0, must-revalidate');
  return new Response(req.method === 'HEAD' ? null : f[1], { status, headers: h });
} };
`;
mkdirSync('dist-worker', { recursive: true });
writeFileSync('dist-worker/worker.mjs', js);
console.log(`Bundled ${Object.keys(files).length} files into dist-worker/worker.mjs (${Math.round(js.length / 1024)} KB)`);
