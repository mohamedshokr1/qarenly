import { fetchText, stripTags, parsePrice, decodeEntities } from '../lib/http.js';

const BASE = 'https://www.amazon.eg';

export function searchUrl(query) {
  return `${BASE}/s?k=${encodeURIComponent(query)}`;
}

const hasResults = (body) => body.includes('data-component-type="s-search-result"');

/**
 * Amazon answers bot-looking requests with a small page that meta-refreshes to the
 * same search URL plus a bm-verify token. Following that URL once returns the real
 * results, so a plain retry is enough here.
 */
async function fetchSearchPage(url) {
  let res = await fetchText(url, { timeoutMs: 9000 });
  for (let attempt = 0; attempt < 2 && !hasResults(res.body); attempt++) {
    const refresh = res.body.match(/content="\d+;\s*URL='([^']+)'/i);
    if (!refresh) break;
    const next = new URL(refresh[1].replace(/&amp;/g, '&'), BASE).href;
    res = await fetchText(next, { timeoutMs: 9000 });
  }
  return res;
}

function parseResults(html) {
  const blocks = html.split('data-component-type="s-search-result"').slice(1);
  const seen = new Set();
  const items = [];

  for (const raw of blocks) {
    const block = raw.slice(0, 20000);

    const asin =
      (block.match(/data-asin="([A-Z0-9]{10})"/) || [])[1] ||
      (block.match(/\/dp\/([A-Z0-9]{10})/) || [])[1];
    if (!asin || seen.has(asin)) continue;

    const h2 = block.match(/<h2[^>]*>([\s\S]{0,900}?)<\/h2>/);
    const title = h2 ? stripTags(h2[1]) : '';
    if (title.length < 6) continue;

    const priceChunk = (block.match(/class="a-offscreen">([^<]{1,40})</) || [])[1];
    const price = parsePrice(priceChunk) ?? parsePrice((block.match(/a-price-whole[^>]*>([\d,]+)</) || [])[1]);
    if (!price) continue;

    const img = (block.match(/class="s-image"[^>]*src="([^"]+)"/) || [])[1] || null;

    seen.add(asin);
    items.push({
      id: asin,
      title,
      price,
      currency: 'EGP',
      image: img ? decodeEntities(img) : null,
      url: `${BASE}/dp/${asin}`,
    });
    if (items.length >= 12) break;
  }

  return items;
}

export async function searchAmazon(query) {
  const url = searchUrl(query);
  const res = await fetchSearchPage(url);

  if (res.status !== 200) {
    return { id: 'amazon', name: 'Amazon.eg', status: 'blocked', reason: `http_${res.status}`, searchUrl: url, query, items: [] };
  }

  const items = parseResults(res.body);
  return {
    id: 'amazon',
    name: 'Amazon.eg',
    status: items.length ? 'ok' : 'empty',
    searchUrl: url,
    query,
    items,
    ms: res.ms,
  };
}
