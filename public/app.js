const form = document.getElementById('search-form');
const input = document.getElementById('q');
const storesEl = document.getElementById('stores');
const summaryEl = document.getElementById('summary');
const chipsEl = document.getElementById('chips');

const STORE_LABEL = { amazon: 'Amazon.eg', noon: 'نون', jumia: 'جوميا' };

const fmt = (n) => new Intl.NumberFormat('ar-EG', { maximumFractionDigits: 0 }).format(n) + ' ج.م';

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const short = (s, n = 46) => (s.length > n ? s.slice(0, n).trimEnd() + '…' : s);

function skeleton() {
  storesEl.innerHTML = ['', ''].map(() => `
    <article class="store">
      <div class="skeleton">
        <div class="bar"></div><div class="bar"></div><div class="bar"></div>
      </div>
    </article>`).join('');
}

function itemHtml(item, isBest) {
  const img = item.image
    ? `<img src="${esc(item.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.visibility='hidden'">`
    : `<img alt="" style="visibility:hidden">`;
  return `
    <a class="item${isBest ? ' cheapest' : ''}" href="${esc(item.url)}" target="_blank" rel="noopener nofollow">
      ${img}
      <div class="info">
        <div class="title">${esc(item.title)}</div>
        <div class="price">${fmt(item.price)}${isBest ? ' <small>الأرخص</small>' : ''}</div>
      </div>
    </a>`;
}

function storeHtml(store, compare) {
  const hasItems = store.status === 'ok' && store.items && store.items.length;
  const head = `
    <header class="store-head">
      <span class="badge ${store.id}">${STORE_LABEL[store.id] || store.id}</span>
      ${hasItems ? `<span class="meta">${store.items.length} نتيجة</span>` : ''}
    </header>`;

  if (!hasItems) {
    const reason =
      store.status === 'blocked'
        ? 'المتجر بيمنع القراءة الآلية لأسعاره، فمش بنقدر نسحب السعر من هنا.'
        : 'مفيش نتائج ظاهرة للمنتج ده على المتجر.';
    return `
      <article class="store">
        ${head}
        <div class="blocked">
          <p>${reason}</p>
          <a class="btn-out" href="${esc(store.searchUrl)}" target="_blank" rel="noopener nofollow">
            ابحث «${esc(store.query || '')}» على ${STORE_LABEL[store.id] || store.id} ↗
          </a>
        </div>
      </article>`;
  }

  return `
    <article class="store">
      ${head}
      ${store.items.slice(0, 5).map((it) => itemHtml(it, compare && compare.url === it.url)).join('')}
    </article>`;
}

function render(data) {
  // A search for a phone also returns its cases and chargers. Anything priced
  // under a tenth of the median result is treated as an accessory and hidden,
  // and the page says how many were hidden.
  const allPrices = data.stores
    .flatMap((s) => (s.items || []).map((i) => i.price))
    .filter((p) => typeof p === 'number' && p > 0)
    .sort((a, b) => a - b);
  const median = allPrices.length ? allPrices[Math.floor(allPrices.length / 2)] : 0;
  const floor = median * 0.1;
  let hiddenAccessories = 0;
  const shown = data.stores.map((s) => {
    if (!s.items || !s.items.length) return s;
    const kept = s.items.filter((i) => !(typeof i.price === 'number' && i.price > 0 && i.price < floor));
    hiddenAccessories += s.items.length - kept.length;
    return { ...s, items: kept };
  });

  // The first item is not always the cheapest one a store returned, so the
  // stores are ordered by the lowest price each one actually has.
  const minPrice = (s) => {
    const prices = (s.items || []).map((i) => i.price).filter((p) => typeof p === 'number' && p > 0);
    return prices.length ? Math.min(...prices) : Infinity;
  };
  const stores = [...shown].sort((a, b) => {
    const av = a.status === 'ok' && a.items?.length ? 0 : 1;
    const bv = b.status === 'ok' && b.items?.length ? 0 : 1;
    if (av !== bv) return av - bv;
    return minPrice(a) - minPrice(b);
  });

  if (data.compare) {
    summaryEl.hidden = false;
    summaryEl.innerHTML = `
      <div class="label">الأرخص بين المتاجر</div>
      <div class="value">${fmt(data.compare.price)}
        <small>— ${STORE_LABEL[data.compare.store] || data.compare.store}</small>
      </div>
      <div class="sub">${esc(short(data.compare.title))}</div>`;
  } else {
    summaryEl.hidden = true;
    summaryEl.innerHTML = '';
  }

  const answered = stores.filter((s) => s.status === 'ok' && s.items && s.items.length).length;
  const accessoryNote = hiddenAccessories
    ? `<p class="fewstores">شيلنا ${hiddenAccessories} نتيجة سعرها أقل من 10% من متوسط الأسعار (${fmt(Math.round(floor))} جنيه)، لأنها غالبًا إكسسوار مش المنتج نفسه.</p>`
    : '';
  const shortNote = answered === 0
    ? '<p class="fewstores">مفيش ولا متجر رجّع نتيجة دلوقتي، فمفيش مقارنة على الصفحة دي.</p>'
    : answered === 1
      ? '<p class="fewstores">متجر واحد بس رجّع نتيجة دلوقتي، فالمقارنة ناقصة: الأرخص هنا مش معناه الأرخص في السوق.</p>'
      : '';
  storesEl.innerHTML = shortNote + accessoryNote + stores.map((s) => storeHtml(s, data.compare)).join('');
}

async function run(query) {
  const q = (query ?? input.value).trim();
  if (!q) return;
  input.value = q;

  const url = new URL(location.href);
  url.searchParams.set('q', q);
  history.replaceState(null, '', url);

  skeleton();
  summaryEl.hidden = true;
  form.querySelector('button').disabled = true;

  try {
    const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'search failed');
    render(data);
  } catch {
    storesEl.innerHTML = `
      <article class="store">
        <div class="blocked"><p>حصلت مشكلة في البحث. جرّب تاني بعد لحظة.</p></div>
      </article>`;
  } finally {
    form.querySelector('button').disabled = false;
  }
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  input.blur();
  run();
});

chipsEl.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-q]');
  if (btn) run(btn.dataset.q);
});

const initial = new URL(location.href).searchParams.get('q');
if (initial) run(initial);
