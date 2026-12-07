// Builds the deployable worker bundle into dist/.
// Static files in public/ are inlined as an assets map so the worker can serve
// the whole site without a separate static host.
import { readFile, writeFile, mkdir, cp, rm } from 'node:fs/promises';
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

const assets = {};
for (const name of ['index.html', 'styles.css', 'app.js']) {
  const body = await readFile(join(root, 'public', name), 'utf8');
  const ext = name.slice(name.lastIndexOf('.'));
  assets[`/${name}`] = { type: TYPES[ext] || 'application/octet-stream', body };
}

await rm(dist, { recursive: true, force: true });
await mkdir(join(dist, 'providers'), { recursive: true });
await mkdir(join(dist, 'lib'), { recursive: true });

await cp(join(root, 'src', 'worker.js'), join(dist, 'worker.js'));
await cp(join(root, 'src', 'providers'), join(dist, 'providers'), { recursive: true });
await cp(join(root, 'src', 'lib'), join(dist, 'lib'), { recursive: true });
await writeFile(join(dist, 'assets.js'), `export const ASSETS = ${JSON.stringify(assets, null, 2)};\n`);

const bytes = Object.values(assets).reduce((sum, a) => sum + a.body.length, 0);
console.log(`built dist/ — ${Object.keys(assets).length} assets, ${(bytes / 1024).toFixed(1)} KB inlined`);
