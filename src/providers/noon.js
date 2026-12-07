import { fetchText, decodeEntities } from '../lib/http.js';

const BASE = 'https://www.noon.com';

export function searchUrl(query) {
  return `${BASE}/egypt-en/search/?q=${encodeURIComponent(query)}`;
}

function collectProducts(node, out, depth = 0) {
  if (!node || depth > 12 || out.length >= 12) return;
  if (Array.isArray(node)) {
    for (const item of node) collectProducts(item, out, depth + 1);
    return;
  }
  if (typeof node !== 'object') return;

  const sku = node.sku || node.sku_code || node.product_sku;
  const name = node.name || node.product_title || node.title;
  const price =
    node.sale_price ?? node.price ?? node.now_price ?? node.price_now ?? node.final_price;
  const numeric = typeof price === 'number' ? price : Number.parseFloat(String(price ?? ''));

  if (sku && name && Number.isFinite(numeric) && numeric > 0) {
    out.push({
      id: String(sku),
      title: String(name),
      price: numeric,
      currency: 'EGP',
      image: node.image_url || node.image || node.thumbnail || null,
      url: `${BASE}/egypt-en/${String(node.url || sku)}/p/`,
    });
  }

  for (const key of Object.keys(node)) collectProducts(node[key], out, depth + 1);
}

function parseResults(html) {
  const match = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/);
  if (!match) return [];
  try {
    const data = JSON.parse(decodeEntities(match[1]));
    const out = [];
    collectProducts(data, out);
    const seen = new Set();
    return out.filter((p) => (seen.has(p.id) ? false : seen.add(p.id)));
  } catch {
    return [];
  }
}

export async function searchNoon(query) {
  const url = searchUrl(query);
  const res = await fetchText(url, { timeoutMs: 8000 });

  if (res.status !== 200) {
    return {
      id: 'noon',
      name: 'noon',
      status: 'blocked',
      reason: `http_${res.status}`,
      searchUrl: url,
      query,
      items: [],
    };
  }

  const items = parseResults(res.body);
  return {
    id: 'noon',
    name: 'noon',
    status: items.length ? 'ok' : 'empty',
    searchUrl: url,
    query,
    items,
    ms: res.ms,
  };
}
