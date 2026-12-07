// Shared renderer for the three design directions.
// Each page provides its own CSS; this only builds the markup.
const STORES = { amazon: 'Amazon.eg', jumia: 'جوميا', noon: 'نون' };
const blockedCopy = 'المتجر بيمنع القراءة الآلية لأسعاره، فمش بنقدر نسحب السعر من هنا.';

const num = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const qInput = document.getElementById('q');
const form = document.getElementById('search');
const results = document.getElementById('results');
const countEl = document.getElementById('count');

function card(item) {
  return `
    <a class="card" href="${esc(item.url)}" target="_blank" rel="noopener nofollow">
      <div class="thumb">
        ${item.image ? `<img src="${esc(item.image)}" alt="" referrerpolicy="no-referrer" loading="lazy">` : ''}
      </div>
      <div class="info">
        <span class="store">${STORES.amazon}</span>
        <h3 class="name">${esc(item.title)}</h3>
        <div class="price"><span class="amount">${num.format(item.price)}</span><span class="cur">ج.م</span></div>
      </div>
    </a>`;
}

function blocked(store) {
  return `
    <article class="card card--blocked">
      <span class="store">${STORES[store.id] || store.id}</span>
      <p class="why">${blockedCopy}</p>
      <a class="out" href="${esc(store.searchUrl)}" target="_blank" rel="noopener nofollow">
        ابحث على ${STORES[store.id] || store.id}
      </a>
    </article>`;
}

function render(data) {
  const withItems = data.stores.filter((s) => s.status === 'ok' && s.items.length);
  const blockedStores = data.stores.filter((s) => s.status !== 'ok' || !s.items.length);
  const items = withItems.flatMap((s) => s.items.slice(0, 6));

  if (countEl) countEl.textContent = items.length ? `${items.length} نتيجة` : '';
  results.innerHTML = items.map(card).join('') + blockedStores.map(blocked).join('');
}

async function run(q) {
  if (!q) return;
  qInput.value = q;
  results.innerHTML = '<div class="loading">بندوّر…</div>';
  try {
    const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
    render(await res.json());
  } catch {
    results.innerHTML = '<div class="loading">حصلت مشكلة، جرّب تاني.</div>';
  }
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  qInput.blur();
  run(qInput.value.trim());
});

document.querySelectorAll('[data-q]').forEach((b) =>
  b.addEventListener('click', () => run(b.dataset.q)),
);

run(new URL(location.href).searchParams.get('q') || 'iphone 15');
