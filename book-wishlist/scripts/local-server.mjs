// Runs the built app + API on this computer, the way Vercel serves them:
//   npm run start:local        (needs a .env with DATABASE_URL and RESULT_SIGNING_SECRET)
// Static files come from dist/, /api/* from the bundles in api/ (Web Request/Response handlers).
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = process.cwd();
const port = Number(process.env.PORT || 3000);
const routes = [
  [/^\/api\/auth\/(signup|login|logout|me)$/, (m) => `api/auth/${m[1]}.js`],
  [/^\/api\/books$/, () => 'api/books/index.js'],
  [/^\/api\/books\/[^/]+$/, () => 'api/books/[id].js'],
  [/^\/api\/search$/, () => 'api/search.js'],
];
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
};

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, `http://localhost:${port}`);
    const route = routes.find(([re]) => re.test(url.pathname));
    if (route) {
      const mod = await import(pathToFileURL(join(root, route[1](url.pathname.match(route[0])))).href);
      const handler = mod[req.method];
      if (!handler) return res.writeHead(405).end();
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const hasBody = !['GET', 'HEAD'].includes(req.method);
      const headers = { ...req.headers, 'x-forwarded-for': req.socket.remoteAddress ?? '' };
      const response = await handler(new Request(url, { method: req.method, headers, body: hasBody ? Buffer.concat(chunks) : undefined }));
      const out = {};
      response.headers.forEach((value, key) => key !== 'set-cookie' && (out[key] = value));
      const cookies = response.headers.getSetCookie();
      if (cookies.length) out['set-cookie'] = cookies;
      return res.writeHead(response.status, out).end(Buffer.from(await response.arrayBuffer()));
    }
    let file = join(root, 'dist', url.pathname);
    try {
      if ((await stat(file)).isDirectory()) throw new Error('dir');
    } catch {
      file = join(root, 'dist', 'index.html'); // SPA fallback, like vercel.json's rewrite
    }
    res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' }).end(await readFile(file));
  })
  .listen(port, () => console.log(`Book Wishlist on http://localhost:${port}`));
