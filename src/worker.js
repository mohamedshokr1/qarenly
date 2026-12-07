import { ASSETS } from './assets.js';
import { searchAmazon } from './providers/amazon.js';
import { searchJumia, searchUrl as jumiaSearchUrl } from './providers/jumia.js';
import { searchNoon } from './providers/noon.js';

// Jumia answers an identified bot, but its robots.txt disallows `*/catalog/` and
// search URLs. The provider is built and tested; it stays off until the project
// owner decides to switch it on. Flip this to true and deploy.
const JUMIA_LIVE = false;

const disabledJumia = (query) =>
  Promise.resolve({
    id: 'jumia',
    name: 'Jumia',
    status: 'blocked',
    reason: 'disabled',
    searchUrl: jumiaSearchUrl(query),
    query,
    items: [],
  });

const PROVIDERS = [
  { id: 'amazon', run: searchAmazon },
  { id: 'jumia', run: JUMIA_LIVE ? searchJumia : disabledJumia },
  { id: 'noon', run: searchNoon },
];

const CACHE_TTL_SECONDS = 600;
const MAX_QUERY_LENGTH = 80;

const json = (data, status = 200, extraHeaders = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      ...extraHeaders,
    },
  });

/**
 * Compares the cheapest visible item per store, and only when at least two stores
 * actually returned prices. With a single store there is nothing to compare, and
 * its cheapest row is usually an accessory rather than the product asked for.
 */
function compareStores(stores) {
  const withItems = stores.filter((s) => s.status === 'ok' && (s.items || []).length);
  if (withItems.length < 2) return null;

  const offers = withItems
    .map((store) => {
      const cheapest = store.items.reduce((min, item) => (item.price < min.price ? item : min), store.items[0]);
      return { store: store.id, price: cheapest.price, url: cheapest.url, title: cheapest.title };
    })
    .sort((a, b) => a.price - b.price);

  return { ...offers[0], others: offers.slice(1) };
}

async function handleSearch(url, ctx) {
  const query = (url.searchParams.get('q') || '').trim().slice(0, MAX_QUERY_LENGTH);
  if (!query) return json({ error: 'missing_query' }, 400);
  const skipCache = url.searchParams.get('nocache') === '1';

  const cacheKey = new Request(`https://qarenly.internal/search?q=${encodeURIComponent(query.toLowerCase())}`);
  const cache = caches.default;
  if (!skipCache) {
    const hit = await cache.match(cacheKey);
    if (hit) {
      const cached = await hit.json();
      return json({ ...cached, cached: true });
    }
  }

  const started = Date.now();
  const results = await Promise.allSettled(PROVIDERS.map((p) => p.run(query)));
  const stores = results.map((r, i) =>
    r.status === 'fulfilled'
      ? r.value
      : { id: PROVIDERS[i].id, status: 'blocked', reason: 'provider_error', items: [], query, searchUrl: '' },
  );

  const payload = {
    query,
    stores,
    compare: compareStores(stores),
    tookMs: Date.now() - started,
  };

  // Only remember answers that actually carry prices, so a blocked sweep is retried next time.
  if (payload.compare || stores.some((s) => (s.items || []).length)) {
    const cacheable = new Response(JSON.stringify(payload), {
      headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': `public, max-age=${CACHE_TTL_SECONDS}` },
    });
    ctx.waitUntil(cache.put(cacheKey, cacheable));
  }

  return json(payload);
}

async function handleHealth(url) {
  const probe = url.searchParams.get('probe');
  const query = url.searchParams.get('q') || 'iphone';
  if (!probe) {
    return json({ ok: true, providers: PROVIDERS.map((p) => p.id) });
  }
  const results = await Promise.allSettled(PROVIDERS.map((p) => p.run(query)));
  return json({
    query,
    providers: results.map((r, i) =>
      r.status === 'fulfilled'
        ? { id: PROVIDERS[i].id, status: r.value.status, reason: r.value.reason, items: (r.value.items || []).length, ms: r.value.ms }
        : { id: PROVIDERS[i].id, status: 'error', error: String(r.reason) },
    ),
  });
}

const ALIASES = { '/a': '/designs/a.html', '/b': '/designs/b.html', '/c': '/designs/c.html' };

function serveAsset(pathname) {
  const path = ALIASES[pathname] || (pathname === '/' ? '/index.html' : pathname);
  const asset = ASSETS[path];
  if (!asset) return null;
  return new Response(asset.body, {
    headers: {
      'content-type': asset.type,
      'cache-control': 'no-cache',
      'x-content-type-options': 'nosniff',
    },
  });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return json({ error: 'method_not_allowed' }, 405);
    }

    if (url.pathname === '/api/search') return handleSearch(url, ctx);
    if (url.pathname === '/api/health') return handleHealth(url);

    const asset = serveAsset(url.pathname);
    if (asset) return asset;

    return new Response(ASSETS['/index.html'].body, {
      status: 200,
      headers: { 'content-type': 'text/html; charset=utf-8' },
    });
  },
};
