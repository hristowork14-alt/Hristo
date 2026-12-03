// Build step: packs .open-next/assets (Next's JS/CSS chunks + public/) into a JS module the
// Worker imports, so it can serve them itself. This avoids Cloudflare's separate static-asset
// upload, which needs its own upload token in the Authorization header — something a proxy
// that injects the API token (as in Claude's cloud sandbox) overwrites. ~300 KB gzipped.
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const root = '.open-next/assets';
const files = {};
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full);
    else if (name !== 'BUILD_ID') files['/' + relative(root, full).split(sep).join('/')] = readFileSync(full).toString('base64');
  }
};
walk(root);
writeFileSync('.open-next/embedded-assets.js', `export default ${JSON.stringify(files)};\n`);
console.log(`embedded ${Object.keys(files).length} static files`);
