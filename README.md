# שעות+משמרות

Hebrew (RTL) PWA for shift tracking and gross salary calculation. Next.js 14 (App Router), Tailwind CSS, TypeScript.
All data lives in each user's own `localStorage` — no accounts, no database.

## Run locally

```bash
npm install
npm run dev      # http://localhost:3000
```

## Deploy free on Vercel via GitHub

1. Create a new empty repository on GitHub (e.g. `shifts-plus`).
2. From this folder:
   ```bash
   git init
   git add .
   git commit -m "Initial commit"
   git branch -M main
   git remote add origin https://github.com/<your-user>/shifts-plus.git
   git push -u origin main
   ```
3. Go to https://vercel.com, sign in with GitHub, click **Add New… → Project**, and import the repository.
4. Leave the defaults (Framework: Next.js) and click **Deploy**. About a minute later you get a link like `https://shifts-plus.vercel.app`.
5. Send the link to coworkers. On iPhone: open it in Safari → Share → **Add to Home Screen**.

Every `git push` to `main` redeploys automatically.

## Notes

- `/api/sync-ics` only fetches feeds from `mishmarot.co.il` (and subdomains) so it can't be used as an open proxy.
  To allow another host, add an environment variable `ALLOWED_ICS_HOSTS` (comma-separated) in Vercel → Settings → Environment Variables, then redeploy.
- Shift times are handled in Israel time (`Asia/Jerusalem`) regardless of the device or server timezone.
- Recurring (`RRULE`) and all-day events in a feed are not expanded; they are skipped.
