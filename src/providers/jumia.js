import { fetchText, decodeEntities } from '../lib/http.js';

const BASE = 'https://www.jumia.com.eg';

// Jumia blocks browser-looking user agents with a Cloudflare challenge, and lets an
// honestly identified bot through (their robots.txt asks for an identifying UA and
// under 200 requests/minute). Note: their robots.txt also disallows `*/catalog/` and
// `/*q=`, so this provider is only switched on when the project owner says so.
export const BOT_UA =
  'QarenlyBot/0.1 (+https://github.com/mohamedshokr1/qarenly; contact: mohamedshokr1@users.noreply.github.com)';

export function searchUrl(query) {
  return `${BASE}/catalog/?q=${encodeURIComponent(query)}`;
}

function parseResults(html) {
  const items = [];
  const seen = new Set();

  for (const raw of html.split('class="prd').slice(1)) {
    const card = raw.slice(0, 9000);

    const name = (card.match(/data-ga4-item_name="([^"]+)"/) || [])[1];
    const price = Number.parseFloat((card.match(/data-ga4-price="([\d.]+)"/) || [])[1]);
    const sku = (card.match(/data-sku="([^"]+)"/) || [])[1];
    const image = (card.match(/data-moengage-product_image="([^"]+)"/) || [])[1];
    const path = (card.match(/href="(\/[^"?]+\.html)"/) || [])[1];

    if (!name || !path || !Number.isFinite(price) || price <= 0) continue;
    const id = sku || path;
    if (seen.has(id)) continue;

    seen.add(id);
    items.push({
      id,
      title: decodeEntities(name),
      price,
      currency: 'EGP',
      image: image ? decodeEntities(image) : null,
      url: BASE + path,
    });
    if (items.length >= 12) break;
  }

  return items;
}

export async function searchJumia(query) {
  const url = searchUrl(query);
  const res = await fetchText(url, {
    timeoutMs: 9000,
    headers: { 'user-agent': BOT_UA, accept: 'text/html,application/xhtml+xml' },
  });

  if (res.status !== 200) {
    return { id: 'jumia', name: 'Jumia', status: 'blocked', reason: `http_${res.status}`, searchUrl: url, query, items: [] };
  }

  const items = parseResults(res.body);
  return {
    id: 'jumia',
    name: 'Jumia',
    status: items.length ? 'ok' : 'empty',
    searchUrl: url,
    query,
    items,
    ms: res.ms,
  };
}
