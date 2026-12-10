# Ember — workout journal

A small black-and-orange workout PWA for your phone. It works immediately with local device storage; connecting your
Supabase project adds a private account and cloud sync.

- Workout name, date prefilled from the phone’s current local date, and workout comments for warm-up, cooldown, HIIT and
  recovery.
- Exercises with names, actual reps and weight for each set, and exercise comments. Optional separate left/right reps,
  final-set RIR and actual rest.
- Your muscle-growth A/B templates, with the exact 17/19 introductory and 21/25 target set counts. Planned weights are
  editable and rep targets are hints; unfilled sets are never recorded as results.
- Drafts saved as you type, history, search, edit, repeat, delete, JSON export/import, and offline logging. No invented
  history or seeded training results.
- A plan reference with the A/B schedule, warm-up, cooldown, progression, cardio circuits and dumbbell plate guide.

## Run locally

Use Node.js 22.12+ or 24.

```sh
npm install
npm run dev
```

Open the address Vite prints. To try it on your phone on the same Wi-Fi, use the printed Network address. Local logging
works over a LAN address; home-screen installation and service-worker offline loading require HTTPS (or localhost on the
same device).

## Connect Supabase

1. Create a Supabase project at https://supabase.com/dashboard.
2. Open the project’s **SQL Editor**, paste [supabase/schema.sql](supabase/schema.sql), and run it. This creates the
   table, owner-only row-level security policies and update trigger.
3. Keep email/password authentication enabled in **Authentication → Providers**. Email confirmations are supported.
4. In **Authentication → URL Configuration**, set the Site URL to your deployed app URL, including the repository path
   (for example `https://YOUR-NAME.github.io/ember/`). Add that URL to Redirect URLs. For local development, also add
   `http://localhost:5173/`. This makes email-confirmation links return to the app.
5. Find the project URL and **publishable key** (or legacy **anon** key) in **Project Settings → API / API Keys**. Never
   use a secret or service_role key in this frontend.
6. In Ember, open **Settings → Supabase connection**, paste the URL and public key, and save. Create an account, confirm
   the email if prompted, then sign in.
7. If you logged workouts before signing in, use **Copy device workouts to this account**. It keeps the originals on the
   device.

You can also copy [.env.example](.env.example) to `.env` and fill in the project URL and publishable (or legacy anon)
key before building. Leave both blank to connect through Settings instead. Never put a secret or service_role key
in a `VITE_` variable: these values are included in the browser build. Local `.env` files are excluded from Git. Connection settings
entered in the app take precedence over build-time values and are saved only in that browser.

The app is complete without a pre-existing project, but cloud storage needs these setup steps. Supabase credentials or a
live database are not included in the repository.

## Put it on your phone with GitHub Pages

1. Put this project in a GitHub repository using a `main` branch. Commit the lockfile, and exclude `.env` and
   `node_modules`.
2. In the repository’s **Settings → Pages → Build and deployment**, select **GitHub Actions** as the source. The
   deployment workflow is included in [.github/workflows/deploy.yml](.github/workflows/deploy.yml); make sure it is
   committed and pushed to GitHub.
3. Optional: add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` as repository **Actions variables** to
   preconfigure your public connection. Otherwise connect from Ember’s Settings on each device.
4. Push to `main`, or run **Deploy Ember to GitHub Pages** under Actions. The workflow runs unit tests, builds, and
   publishes `dist/`.
5. Open the published HTTPS URL on your phone and add it to your home screen. On iPhone: Safari → Share → Add to Home
   Screen. On Android: browser menu → Install app / Add to Home screen.

The build uses relative asset URLs and a service worker scoped to the repository directory, so it supports both a GitHub
Pages project site and a custom domain. No server-side routing is needed.

If the published page is blank and the browser reports a 404 for `/src/main.js` or `manifest.webmanifest`, GitHub Pages
is serving the unbuilt source files. Vite must build the site first. Select **GitHub Actions** as the Pages source,
then open **Actions → Deploy Ember to GitHub Pages → Run workflow** and select `main`. Wait for both the build and
deployment jobs to succeed, then reload the published URL. The workflow publishes `dist/`, which contains the compiled
JavaScript and the files from `public/`.

## How saving works

Every finished workout is saved in IndexedDB first. With a signed-in account, changes sync to Supabase while the app is
open. Offline edits and deletions are queued and retried on reconnection, app focus, or **Sync now**. A failed sync
keeps local changes and shows a message in Settings. Drafts stay on the current device.

Unsigned device workouts and each project/account’s cached workouts are separated. Signing out removes that account from
the visible journal. Browser storage is not encrypted and can be cleared by the browser or the phone, so use cloud sync
or export backups for long-term history. A sign-in or connection change flushes the current draft first.

For the same workout edited on two devices, the last change to reach Supabase wins. This is designed for primarily one
phone; avoid editing the same workout concurrently on multiple devices. Different workouts sync independently. Mobile
background execution is not guaranteed, so reopen Ember to finish syncing.

Backups include saved workouts in the current account/device journal, including pending offline edits. They exclude
sign-in credentials and draft sessions. Import validates the backup and skips IDs already in the journal. Exercise
weights are per dumbbell unless the exercise says otherwise; bodyweight is 0 kg.

Workouts support up to 100 exercises and 100 sets per exercise. The same limits apply when editing, saving,
and restoring backups, so workouts saved at these limits can be exported and imported.

## Verification

```sh
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

The browser tests cover phone layouts, local saving and reload, draft recovery, blank-set validation, unilateral
entries, editing/deleting, backup import/export, offline installation under a repository path, and cloud sync/account
separation with a mocked Supabase API. A live Supabase project is needed to verify the actual database policies and
email delivery.

To use an existing Chromium installation for tests, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to its executable path.

The [Check Ember workflow](.github/workflows/check.yml) runs unit tests, a production build, and browser regressions
on pull requests (including Dependabot), pushes to `main`, and manual runs. Browser regressions cover interrupted
PWA updates and backup roundtrips at the workout limits. Preview screenshot generation is excluded from CI.
