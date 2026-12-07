import { fetchText, stripTags, parsePrice, decodeEntities } from '../lib/http.js';

const BASE = 'https://www.jumia.com.eg';

export function searchUrl(query) {
  return `${BASE}/catalog/?q=${encodeURIComponent(query)}`;
}

function isChallenge(status, body) {
  if (status === 403 || status === 429 || status === 503) return true;
  return /Just a moment|cf-challenge|Attention Required/i.test(body.slice(0, 4000));
}

function parseResults(html) {
  const items = [];
  const cards = html.split(/<article[^>]*class="[^"]*\bprd\b/).slice(1);
  for (const raw of cards) {
    const card = raw.slice(0, 6000);
    const link = (card.match(/href="(\/[^"]*\.html)"/) || [])[1];
    const name = (card.match(/data-gtm-name="([^"]+)"/) || [])[1] || (card.match(/class="name">([^<]+)</) || [])[1];
    const priceText = (card.match(/class="prc">([\s\S]{0,160}?)<\/div>/) || [])[1];
    const price = parsePrice(priceText);
    if (!link || !name || !price) continue;
    const img = (card.match(/data-src="([^"]+)"/) || [])[1];
    items.push({
      id: link,
      title: stripTags(name),
      price,
      currency: 'EGP',
      image: img ? decodeEntities(img) : null,
      url: BASE + link,
    });
    if (items.length >= 12) break;
  }
  return items;
}

export async function searchJumia(query) {
  const url = searchUrl(query);
  const res = await fetchText(url, { timeoutMs: 8000 });

  if (res.status !== 200 || isChallenge(res.status, res.body)) {
    return {
      id: 'jumia',
      name: 'Jumia',
      status: 'blocked',
      reason: isChallenge(res.status, res.body) ? 'bot_challenge' : `http_${res.status}`,
      searchUrl: url,
      query,
      items: [],
    };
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
