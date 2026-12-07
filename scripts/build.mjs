// Builds the deployable worker bundle into dist/.
// Static files in public/ are inlined as an assets map so the worker can serve
// the whole site without a separate static host.
import { readFile, writeFile, mkdir, cp, rm, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8',
};

const raw = {};
const walk = async (dir) => {
  const out = [];
  for (const entry of await readdir(join(root, 'public', dir), { withFileTypes: true })) {
    const rel = dir ? `${dir}/${entry.name}` : entry.name;
    if (entry.isDirectory()) out.push(...(await walk(rel)));
    else out.push(rel);
  }
  return out;
};

const files = (await walk('')).sort();
for (const rel of files) raw[rel] = await readFile(join(root, 'public', rel), 'utf8');

// Cache-busting build id: pages ask for /app.js?v=<id> so a deploy lands
// immediately instead of waiting for browsers to revalidate.
const buildId = createHash('sha256')
  .update(files.map((f) => raw[f]).join('\n'))
  .digest('hex')
  .slice(0, 8);

for (const rel of files) {
  if (!rel.endsWith('.html')) continue;
  raw[rel] = raw[rel]
    .replace('href="/styles.css"', `href="/styles.css?v=${buildId}"`)
    .replace('src="/app.js"', `src="/app.js?v=${buildId}"`)
    .replace('src="/designs/design.js"', `src="/designs/design.js?v=${buildId}"`);
}

const assets = {};
for (const rel of files) {
  const ext = rel.slice(rel.lastIndexOf('.'));
  assets[`/${rel}`] = { type: TYPES[ext] || 'application/octet-stream', body: raw[rel] };
}

await rm(dist, { recursive: true, force: true });
await mkdir(join(dist, 'providers'), { recursive: true });
await mkdir(join(dist, 'lib'), { recursive: true });

await cp(join(root, 'src', 'worker.js'), join(dist, 'worker.js'));
await cp(join(root, 'src', 'providers'), join(dist, 'providers'), { recursive: true });
await cp(join(root, 'src', 'lib'), join(dist, 'lib'), { recursive: true });
await writeFile(join(dist, 'assets.js'), `export const ASSETS = ${JSON.stringify(assets, null, 2)};\n`);

const bytes = Object.values(assets).reduce((sum, a) => sum + a.body.length, 0);
console.log(`built dist/ — ${Object.keys(assets).length} assets, ${(bytes / 1024).toFixed(1)} KB inlined, build ${buildId}`);
