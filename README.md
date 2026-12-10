# Ember — workout journal

A workout PWA with A/B templates, reps and weights, notes, searchable history, and JSON backups.
Workouts save in your browser; Supabase adds optional account sign-in and cloud sync.
Blank sets are not recorded. Weights are per dumbbell unless stated otherwise; use 0 kg for bodyweight.

## Run locally

Use Node.js 24, or 22.12+.

```sh
npm ci
npm run dev
```

Open Vite’s localhost URL. For offline testing, run `npm run build`, then `npm run preview`.
Use the published HTTPS site for testing or installing the PWA on your phone.

## Deploy to GitHub Pages

1. In the repository’s **Settings → Pages**, select **GitHub Actions** as the source.
2. Push to `main`, or manually run **Deploy Ember to GitHub Pages** in **Actions**.
   The [deployment workflow](.github/workflows/deploy.yml) runs unit tests, builds, and publishes `dist/`. Wait for it to succeed.
3. Open the published URL on your phone. On iPhone, use **Safari → Share → Add to Home Screen**.
   On Android, use the browser’s **Install app / Add to Home screen** option.

A blank page with a `/src/main.js` 404 means Pages is serving unbuilt source. Select **GitHub Actions**
as the Pages source and rerun the deployment.

## Connect Supabase (optional)

1. Create a project in the [Supabase Dashboard](https://supabase.com/dashboard).
2. Run [supabase/schema.sql](supabase/schema.sql) in its **SQL Editor** to create the workouts table and owner-only access policies.
3. Enable email/password sign-in and user sign-ups under **Authentication**.
4. In **Authentication → URL Configuration**, set **Site URL** to your published app URL and add it to **Redirect URLs**.
   Include the repository path, for example `https://YOUR-NAME.github.io/ember/`.
   For local sign-in, also add the URL Vite prints (usually `http://localhost:5173/`).
5. Copy the project URL and **publishable key** (or legacy **anon** key) from **Project Settings → API / API Keys**.
6. In **Ember → Settings → Supabase connection**, save both values. Create an account, confirm the email if required, and sign in.
7. To upload workouts logged before sign-in, select **Copy device workouts to this account**. Device originals are kept.

Never use a secret or `service_role` key in this app.

To preconfigure the deployed site, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` under
**GitHub Settings → Secrets and variables → Actions → Variables**, then redeploy.
For local builds, copy [.env.example](.env.example) to `.env` and fill in the same public values.
Values entered in Ember’s Settings override build settings and are saved separately in each browser.
All `VITE_` values are included in the browser build; local `.env` files are excluded from Git.

## Saving and backups

- Finished workouts save locally first. Account changes sync while the app is open; offline edits and deletions are queued.
  Check **Settings** for sync errors or use **Sync now** to retry. Reopen the app to finish syncing.
- Drafts stay on the current device and are excluded from backups. Use one app window when editing drafts.
- Device-only and account journals are separate. Signing out hides that account’s journal.
  Browser storage can be cleared, so export backups for long-term history.
- **Export JSON** includes saved workouts in the current journal, including pending edits. Import skips IDs already present.
  Imports accept up to 15 MiB and 10,000 workouts. Each workout supports up to 100 exercises and 100 sets per exercise.
- If the same workout is edited on multiple devices, the last version uploaded wins.

## Checks

```sh
npm test
npm run build
npx playwright install --with-deps chromium
npm run test:e2e
```

The [Check Ember workflow](.github/workflows/check.yml) runs unit tests, builds, and browser regressions on pull requests
and pushes to `main`. Cloud tests use a mocked Supabase API; database policies and email delivery need live-project verification.
