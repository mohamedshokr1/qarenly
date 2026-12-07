# Qarenly · قارن-لي

A small price comparison site for Egyptian stores. Type a product name and see its price on Amazon.eg, noon and Jumia side by side, each price linking to the product page. The interface is Arabic and RTL, built for a phone first.

**Live site:** https://qarenly.fkdc60.workers.dev

---

## Store status

| Store | Status | Details |
| --- | --- | --- |
| Amazon.eg | ✅ live | The search results page is parsed for title, price, link and image. Roughly 12 results per search, about 1.2s. |
| Jumia | 🟡 built, switched off | Jumia rejects any spoofed browser user agent but answers an honestly identified bot. The provider is written and tested (12 results per search). Their `robots.txt` disallows `*/catalog/` and `/*q=`, so it ships disabled until the project owner decides. To turn it on: set `JUMIA_LIVE = true` in `src/worker.js`. |
| noon | ⛔ blocked | Every path returns a 520 edge error to automated requests, including their API hosts, sitemap and robots.txt. |

The site reports the real state of each store. When a store cannot be read it shows a button that opens that store's own search instead of displaying a price nobody verified.

## How it works

- The search box calls `/api/search?q=...` on the same Worker.
- Each store is its own module in `src/providers/` returning the same shape:
  `{ id, status: 'ok' | 'blocked' | 'empty', items: [{ title, price, url, image }] }`
- Successful answers are cached in Cloudflare's cache for 10 minutes so the stores are not hammered.
- Amazon sometimes answers with a small verification page before the results, so the provider follows its `bm-verify` redirect once.

## Run it

```bash
node scripts/build.mjs
CLOUDFLARE_API_TOKEN=... CLOUDFLARE_ACCOUNT_ID=... bash scripts/deploy.sh
```

`scripts/build.mjs` bundles the Worker and inlines `public/` into it, so the site and the API ship as one deployment.

## Design directions

Three different structures live side by side for review, each a full page with its own layout, type and navigation:

- `/a` — a comparison tool: thin search bar, no hero, dense table, price in one aligned column.
- `/b` — a magazine cover: oversized Arabic headline filling the first screen, asymmetric layout, one large product image, thin store strip.
- `/c` — a mobile app: narrow centered column, fixed search, stacked cards, bottom tab bar.

`/` still serves the first version.

## Next steps

- noon and Jumia need a route they allow (official affiliate or partner API) or a paid rendering service. The block is on their side, not ours.
- Same-product matching across stores: today each store's results are listed on their own.

## Layout

```
public/            front end (HTML/CSS/JS)
src/worker.js      router, /api/search, /api/health
src/providers/     one module per store
src/lib/http.js    fetch and parsing helpers
scripts/build.mjs  builds dist/
scripts/deploy.sh  deploys to Cloudflare
```

## Notes

- Prices change. The page shows the reading taken at search time; the final price is always the one on the store's own page.
- Reading store pages automatically can stop working at any time if a store changes its protection.
