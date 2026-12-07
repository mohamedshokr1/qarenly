# قارن-لي · Qarenly

مقارنة أسعار بسيطة بين المتاجر المصرية: تكتب اسم المنتج، والموقع يجيب لك أسعاره من أمازون مصر ونون وجوميا مع لينك لكل منتج.

A small price comparison site for Egyptian stores: type a product name and see its price on Amazon.eg, noon and Jumia side by side, each with a link to the product page.

**الموقع / Live site:** https://qarenly.fkdc60.workers.dev

---

## العربية

### إيه اللي شغال دلوقتي

| المتجر | الحالة | التفاصيل |
| --- | --- | --- |
| Amazon.eg | ✅ شغال | بنقرا صفحة نتائج البحث ونسحب الاسم والسعر واللينك والصورة |
| Jumia | 🟡 جاهز ومتقفّل | بتحجب أي UA مزوّر، وبترد عادي على بوت معرّف بنفسه. البروفايدر متبني ومتجرّب (١٢ نتيجة/بحث)، بس robots.txt بتاعهم فيه `Disallow: */catalog/` و`Disallow: /*q=`، فهو متقفّل لحد ما صاحب المشروع يقرر. للتشغيل: `JUMIA_LIVE = true` في `src/worker.js` |
| noon | ⛔ محجوب | السيرفر بيرجّع خطأ 520 (رفض من الـ edge) لأي طلب آلي |

الموقع بيعرض الحالة الحقيقية لكل متجر، ولو المتجر محجوب بيظهر زر يفتح البحث بتاعه على المتجر نفسه بدل ما يعرض سعر مش متأكد منه.

### طريقة الشغل

- الواجهة صفحة واحدة، عربي RTL، مصممة للموبايل الأول.
- البحث بيروح لـ `/api/search?q=...` على نفس الـ Worker.
- كل متجر له ملف مستقل في `src/providers/` وبيرجّع نفس الشكل:
  `{ id, status: 'ok' | 'blocked' | 'empty', items: [{ title, price, url, image }] }`
- النتائج الناجحة بتتخزن في كاش Cloudflare لمدة 10 دقايق، عشان منضربش المتجر بطلبات كتير.
- أمازون بترجّع أحيانًا صفحة تحقق صغيرة قبل النتائج، فالبروفايدر بيعيد الطلب مرة واحدة على اللينك اللي فيه `bm-verify`.

### التشغيل

```bash
node scripts/build.mjs          # يبني dist/ ويضمّن ملفات public جوه الـ worker
CLOUDFLARE_API_TOKEN=... CLOUDFLARE_ACCOUNT_ID=... bash scripts/deploy.sh
```

### التصميمات

تلات اتجاهات تحت بعض للتجربة: `/a` نضيف فاتح (Tajawal)، `/b` غامق فخم (Almarai)، `/c` جريء ملوّن (Cairo). الصفحة الرئيسية `/` لسه التصميم الأول.

### الخطوة الجاية

- نون وجوميا: محتاجين طريق مسموح رسميًا (Affiliate/Partner API) أو خدمة قراءة مدفوعة، لأن الحجب من عندهم مش من عندنا.
- مقارنة نفس المنتج بين المتاجر (دلوقتي بنعرض نتائج كل متجر لوحده).

---

## English

### What works today

| Store | Status | Details |
| --- | --- | --- |
| Amazon.eg | ✅ live | Search results page is parsed for title, price, link and image |
| Jumia | 🟡 built, off | Blocks any spoofed UA, but answers an honestly identified bot. The provider is written and tested (12 results per search); their robots.txt disallows `*/catalog/` and `/*q=`, so it ships disabled until the owner decides. To turn it on: `JUMIA_LIVE = true` in `src/worker.js` |
| noon | ⛔ blocked | Returns a 520 edge error to any automated request |

The site shows the real state of each store. When a store is blocked it offers a button that opens that store's own search instead of showing an unverified price.

### How it works

- One page, Arabic RTL, mobile-first.
- The search box calls `/api/search?q=...` on the same Worker.
- Each store is its own module in `src/providers/` returning the same shape:
  `{ id, status: 'ok' | 'blocked' | 'empty', items: [{ title, price, url, image }] }`
- Successful answers are cached in Cloudflare's cache for 10 minutes so we don't hammer the store.
- Amazon sometimes answers with a small verification page before the results, so the provider follows its `bm-verify` redirect once.

### Run it

```bash
node scripts/build.mjs
CLOUDFLARE_API_TOKEN=... CLOUDFLARE_ACCOUNT_ID=... bash scripts/deploy.sh
```

### Design directions

Three prototypes live side by side: `/a` light and clean (Tajawal), `/b` dark and premium (Almarai), `/c` bold and colourful (Cairo). `/` still serves the first version.

### Next steps

- noon and Jumia need a route they actually allow (official affiliate/partner API) or a paid rendering service; the block is on their side, not ours.
- Same-product matching across stores (today each store's results are listed on their own).

---

## هيكل المشروع · Layout

```
public/            الواجهة (HTML/CSS/JS) — front end
src/worker.js      الراوتر و /api/search و /api/health
src/providers/     بروفايدر لكل متجر — one module per store
src/lib/http.js    fetch + parsing helpers
scripts/build.mjs  يبني dist/ — builds the bundle
scripts/deploy.sh  ينشر على Cloudflare — deploys
```

## ملاحظات · Notes

- الأسعار بتتغير، والصفحة بتعرض آخر قراءة لحظة البحث. السعر النهائي دايمًا على صفحة المتجر.
- قراءة صفحات المتاجر آليًا ممكن تتغير في أي وقت لو المتجر عدّل حمايته.
