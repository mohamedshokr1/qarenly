// Builds the deployable worker bundle into dist/.
// Static files in public/ are inlined as an assets map so the worker can serve
// the whole site without a separate static host.
import { readFile, writeFile, mkdir, cp, rm } from 'node:fs/promises';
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
for (const name of ['index.html', 'styles.css', 'app.js']) {
  raw[name] = await readFile(join(root, 'public', name), 'utf8');
}

// Cache-busting build id: the page asks for /app.js?v=<id> so a deploy lands
// immediately instead of waiting for browsers to revalidate.
const buildId = createHash('sha256')
  .update(raw['styles.css'] + raw['app.js'])
  .digest('hex')
  .slice(0, 8);

raw['index.html'] = raw['index.html']
  .replace('/styles.css', `/styles.css?v=${buildId}`)
  .replace('/app.js', `/app.js?v=${buildId}`);

const assets = {};
for (const name of ['index.html', 'styles.css', 'app.js']) {
  const ext = name.slice(name.lastIndexOf('.'));
  assets[`/${name}`] = { type: TYPES[ext] || 'application/octet-stream', body: raw[name] };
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
