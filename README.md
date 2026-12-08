<p align="center">
  <a href="https://qarenly.fkdc60.workers.dev/"><img src="docs/desktop.png" alt="Qarenly on desktop" width="640"></a>
  &nbsp;&nbsp;
  <a href="https://qarenly.fkdc60.workers.dev/"><img src="docs/mobile.png" alt="Qarenly on mobile" width="188"></a>
</p>

<div align="center">
  <img src="assets/header.svg" alt="Qarenly — قارن-لي" width="100%">
</div>

# Qarenly

Type a product name and see its price on the Egyptian stores side by side, cheapest first, each price a link to the product page. The interface is Arabic and RTL, built for a phone before anything else.

**Live site:** https://qarenly.fkdc60.workers.dev

## Store status

| Store | Status | Details |
| --- | --- | --- |
| Amazon.eg | Live | Search results are parsed for title, price, link and image. Around 12 results per search, about 1.2 s. |
| Jumia | Built, switched off | Jumia rejects a spoofed browser user agent but answers an honestly identified bot. The provider is written and tested at 12 results per search. Their `robots.txt` disallows `*/catalog/` and `/*q=`, so it ships disabled until the owner decides. |
| noon | Blocked | Every path returns a 520 edge error to automated requests, including their API hosts, sitemap and `robots.txt`. |

When a store cannot be read, the page says so and offers a button that opens that store's own search instead of showing a price nobody verified.

## How it works

- The search box calls `/api/search?q=...` on the same Worker that serves the page.
- Each store is its own module in `src/providers/`, all returning the same shape:

  ```js
  { id, status: 'ok' | 'blocked' | 'empty', items: [{ title, price, url, image }] }
  ```

- Successful answers sit in Cloudflare's cache for 10 minutes, so the stores are not hammered.
- Amazon sometimes answers with a small verification page before the results, so its provider follows the `bm-verify` redirect once.

## Run it

```bash
node scripts/build.mjs
CLOUDFLARE_API_TOKEN=... CLOUDFLARE_ACCOUNT_ID=... bash scripts/deploy.sh
```

`scripts/build.mjs` bundles the Worker and inlines `public/` into it, so the site and the API ship as one deployment.

## Configuration

| Name | Where | What it does |
| --- | --- | --- |
| `CLOUDFLARE_API_TOKEN` | environment, deploy only | Token used by `scripts/deploy.sh` to upload the Worker |
| `CLOUDFLARE_ACCOUNT_ID` | environment, deploy only | The Cloudflare account the Worker belongs to |
| `JUMIA_LIVE` | `src/worker.js` | `false` ships Jumia disabled; set `true` to switch the provider on |
| `CACHE_TTL_SECONDS` | `src/worker.js` | How long a successful search is cached, 600 by default |

## Design directions

Three different structures live side by side for review. Each is a full page with its own layout, type and navigation.

| Path | Direction | Structure |
| --- | --- | --- |
| `/a` | Comparison tool | Thin search bar, no hero, dense table, price in one aligned column |
| `/b` | Magazine cover | Oversized Arabic headline filling the first screen, asymmetric layout, one large product image, thin store strip |
| `/c` | Mobile app | Narrow centered column, fixed search, stacked cards, bottom tab bar |

`/` still serves the first version.

## Layout

```
public/            front end (HTML, CSS, JS)
public/designs/    the three design directions
src/worker.js      router, /api/search, /api/health
src/providers/     one module per store
src/lib/http.js    fetch and parsing helpers
scripts/build.mjs  builds dist/
scripts/deploy.sh  deploys to Cloudflare
assets/            README artwork
```

## Next steps

- noon and Jumia need a route they allow: an official affiliate or partner API, or a paid rendering service. The block is on their side, not ours.
- Same-product matching across stores. Today each store's results are listed on their own.

## Notes

- Prices change. The page shows the reading taken at search time; the final price is always the one on the store's own page.
- Reading store pages automatically can stop working at any time if a store changes its protection.

<img src="assets/divider.svg" width="100%" alt="">

<div dir="rtl">

# قارن-لي

تكتب اسم منتج، تشوف سعره في المتاجر المصرية جنب بعضه، الأرخص الأول، وكل سعر لينك لصفحة المنتج. الواجهة عربي RTL ومصممة للموبايل قبل أي حاجة.

**الموقع:** https://qarenly.fkdc60.workers.dev

## حالة المتاجر

| المتجر | الحالة | التفاصيل |
| --- | --- | --- |
| أمازون مصر | شغال | بنقرا صفحة نتائج البحث ونسحب الاسم والسعر واللينك والصورة. حوالي ١٢ نتيجة في البحث، في حدود ١.٢ ثانية. |
| جوميا | متبني ومتقفّل | جوميا بترفض أي UA بيقول إنه متصفح، وبترد عادي على بوت معرّف بنفسه. البروفايدر متبني ومتجرّب (١٢ نتيجة). `robots.txt` بتاعهم فيه `Disallow` على `*/catalog/` و`/*q=`، فهو متقفّل لحد ما صاحب المشروع يقرر. |
| نون | محجوب | كل المسارات بترجّع خطأ 520 من الـ edge لأي طلب آلي، حتى هوستات الـ API والـ sitemap والـ `robots.txt`. |

لما متجر يتعذر قراءته، الصفحة بتقول كده وبتدّي زرار يفتح البحث بتاع المتجر نفسه، بدل ما تعرض سعر مش متأكد منه.

## طريقة الشغل

- صندوق البحث بينادي `/api/search?q=...` على نفس الـ Worker اللي بيخدم الصفحة.
- كل متجر في ملف مستقل جوه `src/providers/`، وكله بيرجّع نفس الشكل:

  ```js
  { id, status: 'ok' | 'blocked' | 'empty', items: [{ title, price, url, image }] }
  ```

- النتايج الناجحة بتتقعد في كاش Cloudflare ١٠ دقايق، عشان منضربش المتاجر بطلبات كتير.
- أمازون ساعات بترجّع صفحة تحقق صغيرة قبل النتايج، فالبروفايدر بيمشي على تحويلة `bm-verify` مرة واحدة.

## التشغيل

```bash
node scripts/build.mjs
CLOUDFLARE_API_TOKEN=... CLOUDFLARE_ACCOUNT_ID=... bash scripts/deploy.sh
```

`scripts/build.mjs` بيجمع الـ Worker ويضمّن `public/` جواه، فالموقع والـ API بينزلوا نشرة واحدة.

## الإعدادات

| الاسم | المكان | بيعمل إيه |
| --- | --- | --- |
| `CLOUDFLARE_API_TOKEN` | متغير بيئة، للنشر بس | التوكن اللي `scripts/deploy.sh` بيرفع بيه الـ Worker |
| `CLOUDFLARE_ACCOUNT_ID` | متغير بيئة، للنشر بس | حساب Cloudflare اللي الـ Worker تابع له |
| `JUMIA_LIVE` | `src/worker.js` | `false` معناها جوميا متقفّل، و`true` بتشغّله |
| `CACHE_TTL_SECONDS` | `src/worker.js` | مدة كاش البحث الناجح، ٦٠٠ ثانية افتراضيًا |

## اتجاهات التصميم

تلات هوياكل مختلفة تحت بعض للمراجعة، كل واحد صفحة كاملة بجريد وخط وتنقل مختلف.

| المسار | الاتجاه | الهيكل |
| --- | --- | --- |
| `/a` | أداة مقارنة | بار سيرش رفيع، مفيش هيرو، جدول كثيف، السعر في عمود واحد متساوي |
| `/b` | غلاف مجلة | عنوان عربي ضخم بياخد الشاشة الأولى، تخطيط غير متماثل، صورة منتج واحدة كبيرة، شريط متاجر رفيع |
| `/c` | تطبيق موبايل | عمود ضيق في النص، سيرش ثابت، كروت متراكبة، بار تنقل تحت |

الصفحة الرئيسية `/` لسه النسخة الأولى.

## هيكل المشروع

```
public/            الواجهة (HTML وCSS وJS)
public/designs/    التلات اتجاهات
src/worker.js      الراوتر و /api/search و /api/health
src/providers/     ملف لكل متجر
src/lib/http.js    أدوات الجلب والتحليل
scripts/build.mjs  يبني dist/
scripts/deploy.sh  ينشر على Cloudflare
assets/            صور الـ README
```

## الخطوة الجاية

- نون وجوميا محتاجين طريق مسموح رسميًا: Affiliate أو Partner API، أو خدمة قراءة مدفوعة. الحجب من عندهم مش من عندنا.
- مطابقة نفس المنتج بين المتاجر. دلوقتي نتايج كل متجر بتتعرض لوحدها.

## ملاحظات

- الأسعار بتتغير. الصفحة بتعرض آخر قراءة لحظة البحث، والسعر النهائي دايمًا على صفحة المتجر.
- قراءة صفحات المتاجر آليًا ممكن تتوقف في أي وقت لو المتجر غيّر حمايته.

</div>
