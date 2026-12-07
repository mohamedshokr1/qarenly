const DEFAULT_UA =
  'Mozilla/5.0 (Linux; Android 13; SM-X200) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Mobile Safari/537.36';

export async function fetchText(url, { timeoutMs = 8000, headers = {} } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const started = Date.now();
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'user-agent': DEFAULT_UA,
        accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'accept-language': 'en-EG,en;q=0.9,ar;q=0.8',
        ...headers,
      },
      cf: { cacheTtl: 0 },
    });
    const body = await res.text();
    return { status: res.status, finalUrl: res.url, body, ms: Date.now() - started };
  } catch (err) {
    return { status: 0, finalUrl: url, body: '', ms: Date.now() - started, error: String((err && err.message) || err) };
  } finally {
    clearTimeout(timer);
  }
}

export function decodeEntities(input) {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)));
}

export function stripTags(html) {
  return decodeEntities(html.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
}

/** Pulls the first plausible price out of a chunk of markup/text. */
export function parsePrice(text) {
  if (!text) return null;
  const cleaned = decodeEntities(text).replace(/\u00a0/g, ' ');
  const currencyFirst = cleaned.match(/(?:EGP|E£|ج\.?\s?م)\s*([\d][\d,.\s]*)/i);
  const plain = currencyFirst || cleaned.match(/([\d][\d,.]{2,})\s*(?:EGP|E£|ج\.?\s?م)?/);
  if (!plain) return null;
  const digits = plain[1].replace(/[,\s]/g, '');
  const value = Number.parseFloat(digits);
  return Number.isFinite(value) && value > 0 ? value : null;
}
