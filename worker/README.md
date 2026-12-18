# راه‌اندازی آمارگیر دقیق (Cloudflare Worker + D1 رایگان)

این ورکر رایگان (تا **۱۰۰٬۰۰۰ رویداد در روز** روی پلن رایگان Cloudflare) آمار دقیق بازدید، بازدیدکنندگان یکتا، شروع بازی، پیروزی‌ها، اشتراک‌گذاری کارت، منابع ورودی (تلگرام/اینستاگرام/لینک چالش) و تفکیک موبایل/دسکتاپ را ثبت می‌کند.

## مراحل نصب در ۳ دقیقه

```bash
cd worker
npx wrangler login
npx wrangler d1 create triwizard-maze-stats
```

1. مقدار `database_id` چاپ‌شده را داخل `worker/wrangler.toml` قرار بده.
2. جدول دیتابیس را بساز:
   ```bash
   npx wrangler d1 execute triwizard-maze-stats --remote --file=schema.sql
   ```
3. یک کلید محرمانه برای داشبورد آمارت ست کن:
   ```bash
   npx wrangler secret put STATS_KEY
   ```
4. ورکر را دیپلوی کن:
   ```bash
   npx wrangler deploy
   ```
5. آدرس ورکر (مثلاً `https://triwizard-maze-stats.<your-name>.workers.dev`) را داخل فایل `src/analytics.js` در ثابت `ANALYTICS_ENDPOINT` قرار بده و `git push` کن!
6. برای دیدن داشبورد زنده روی گوشی یا دسکتاپ باز کن:
   ```
   https://chi.faragomancb.ir/maze/stats.html
   ```
