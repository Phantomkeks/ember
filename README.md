# Ember

A workout journal as PWA. Workouts are saved in your browser or in Supabase via optional cloud sync.

## Run locally

```sh
npm ci
npm run dev
```

## Tests

`npm test` runs the fast Node unit tests for workout validation, history ordering,
backup compatibility, connection settings, and timer calculations. Both checks and
deployments run these tests; new `tests/*.test.js` files are picked up automatically.

`npm run lint` checks the code with oxlint and `npm run fmt` formats it with oxfmt
(`npm run fmt:check` only reports differences). The check workflow runs both.

For browser checks, install Chromium once and run:

```sh
npx playwright install chromium
npm run test:e2e -- --grep-invert "captures the phone and desktop previews"
```

The browser suite builds and serves the production app and covers workout editing,
draft recovery, backups, rest timers, offline use, and cloud sync with a mocked
Supabase backend. The check workflow runs it in Chromium with one worker and
excludes preview screenshots. Deployments run unit tests and a build, keeping
browser installation and browser tests out of the deployment job. Running
`npm run test:e2e` without the filter also refreshes the images in `docs/`.

## Deploy to GitHub Pages

1. In the repository’s **Settings → Pages**, select **GitHub Actions** as the source.
2. Push to `main`, or manually run **Deploy Ember to GitHub Pages** in **Actions**.
   The [deployment workflow](.github/workflows/deploy.yml) runs unit tests, builds, and publishes `dist/`. Wait for it to succeed.
3. Open the published URL on your phone. On iPhone, use **Safari → Share → Add to Home Screen**.
   On Android, use the browser’s **Install app / Add to Home screen** option.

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
- If the same workout is edited on multiple devices, the last version uploaded wins.
