# Movie Night Matcher — Free (₹0) Production Deployment Guide

This setup deploys Movie Night Matcher at **₹0** with **no credit card, billing account, or Firebase Blaze plan required**:

- **Firebase Spark Plan:** Authentication (Email/Password + Anonymous), Cloud Firestore, and static Web Hosting.
- **Vercel Hobby Plan (Node.js Serverless Runtime):** All 17 authenticated backend API endpoints (`/api/<endpoint>`).
- **TMDB API (Non-Commercial Free Tier):** Read Access Token kept strictly server-side in Vercel Environment Variables.

> **Important Eligibility Limits**
> - **Vercel Hobby** is strictly for personal / non-commercial projects (1M function invocations/mo, 100 GB bandwidth/mo; no billing card required).
> - **TMDB API** is free strictly for non-commercial use with attribution (TMDB + JustWatch attribution is already included in the UI).
> - **Firebase Spark** limits: Auth 50,000 MAU (no SMS Phone Auth), Firestore 50,000 reads/day, 20,000 writes/day, 20,000 deletes/day, 1 GiB storage, Hosting 10 GB storage / **360 MB/day** data transfer.
>   - If static Hosting traffic ever exceeds 360 MB/day, move the exported `dist/` folder to **Cloudflare Pages** (free, no card, unlimited static bandwidth) with a `_redirects` file containing `/* /index.html 200`.

---

## 1. Required Production Environment Variables

### Backend (Vercel Project Settings -> Environment Variables — Server-Only)

Copy keys from `functions/.env.example` (**never commit real values**):

| Variable | Description |
|---|---|
| `FIREBASE_PROJECT_ID` | Production Firebase project ID |
| `FIREBASE_CLIENT_EMAIL` | Service account email (`firebase-adminsdk-...@...iam.gserviceaccount.com`) |
| `FIREBASE_PRIVATE_KEY` | Service account private key (preserve `\n` escapes) |
| `TMDB_API_TOKEN` | TMDB v4 Read Access Token (server-side only) |
| `ALLOWED_ORIGINS` | Comma-separated exact HTTPS origins, e.g. `https://<project-id>.web.app,https://<project-id>.firebaseapp.com` (no trailing slash, no wildcards) |
| `RATE_LIMIT_BACKEND` | Set to `firestore` (persistent cross-instance limiting; also auto-selected when `VERCEL=1`) |

### Frontend (Local build-time `.env.production.local` or CI — Public Only)

- `EXPO_PUBLIC_FIREBASE_API_KEY`
- `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN`
- `EXPO_PUBLIC_FIREBASE_PROJECT_ID`
- `EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET`
- `EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
- `EXPO_PUBLIC_FIREBASE_APP_ID`
- `EXPO_PUBLIC_USE_FIREBASE_EMULATORS=false`
- `EXPO_PUBLIC_API_BASE_URL=https://<your-vercel-project>.vercel.app` (no trailing slash)

> Never put `TMDB_API_TOKEN` or Firebase Admin credentials in any `EXPO_PUBLIC_*` variable.

---

## 2. Manual Firebase Spark Setup (Dashboard)

1. Go to [Firebase Console](https://console.firebase.google.com/) and create a new project on the **Spark (Free)** plan. **Do NOT upgrade to Blaze or attach a billing card.**
2. **Authentication -> Sign-in method:** Enable **Email/Password** and **Anonymous**.
3. **Firestore Database -> Create database:** Choose **Production mode** and select a nearby region (e.g. `asia-south1`).
4. **Project Settings -> General -> Your apps:** Register a **Web app** and copy the 6 public config values into your production `.env.production.local` (gitignored).
5. **Project Settings -> Service accounts:** Click **Generate new private key**. Copy `project_id`, `client_email`, and `private_key` into Vercel Environment Variables, then delete the downloaded JSON file from disk so it is never committed.
6. Update `.firebaserc` (locally or in your deployment branch) to point `default` to your new Firebase project ID.
7. Deploy security rules and indexes (NO Cloud Functions deployment):
   ```powershell
   npx.cmd firebase deploy --only firestore:rules,firestore:indexes
   ```

---

## 3. Manual Vercel Hobby Setup (Dashboard)

1. Sign in to [Vercel](https://vercel.com/) with GitHub on the **Hobby (Free)** plan (no credit card required).
2. Import the `Movie-Night-Matcher` repository.
3. Set **Root Directory** to `functions` (so Vercel uses `functions/package.json`, `functions/vercel.json`, and `functions/api/[endpoint].ts` without installing Expo/React Native).
4. Add all 6 backend environment variables listed in Section 1.
5. Deploy. Note your assigned URL: `https://<your-vercel-project>.vercel.app`.
6. Verify liveness:
   ```powershell
   curl https://<your-vercel-project>.vercel.app/api/health
   # Expected: {"status":"ok","endpoints":17}
   ```
7. Verify unauthenticated protection:
   ```powershell
   curl -X POST https://<your-vercel-project>.vercel.app/api/tmdbGetGenres
   # Expected: HTTP 401 {"error":{"code":"unauthenticated",...}}
   ```

---

## 4. Build & Deploy Static Web App (Firebase Hosting Spark)

1. Set `EXPO_PUBLIC_API_BASE_URL` and the 6 Firebase public keys in `.env.production.local` with `EXPO_PUBLIC_USE_FIREBASE_EMULATORS=false`.
2. Export the static web bundle to `dist/`:
   ```powershell
   npx.cmd expo export --platform web --output-dir dist
   ```
3. Deploy Hosting only:
   ```powershell
   npx.cmd firebase deploy --only hosting
   ```
4. **Firebase Console -> Authentication -> Settings -> Authorized domains:** Add your live Hosting domain(s) (`<project-id>.web.app` and `<project-id>.firebaseapp.com`).
5. Confirm `ALLOWED_ORIGINS` on Vercel contains those exact origins (redeploy Vercel if you changed env vars).

---

## 5. Android Standalone APK (Optional Free Step)

Before building a standalone APK with free **Expo EAS Build** (15 Android builds/mo, no card required):
1. Add `android.package` to `app.json` (for example `"com.shashank.movienightmatcher"`).
2. Add `eas.json` with a `preview` profile setting `"android": { "buildType": "apk" }`.
3. Set the production `EXPO_PUBLIC_*` environment variables (with `EXPO_PUBLIC_USE_FIREBASE_EMULATORS=false` and `EXPO_PUBLIC_API_BASE_URL`) as EAS environment variables.
4. Run `npx.cmd eas-cli@latest build --platform android --profile preview`.

---

## 6. Local Development & Emulator Workflow (Unchanged)

Local development continues using `.env.local` (`EXPO_PUBLIC_USE_FIREBASE_EMULATORS=true`, `EXPO_PUBLIC_FIREBASE_EMULATOR_HOST=localhost`) and `functions/.secret.local`:
- `npx.cmd firebase emulators:start --only auth,firestore,functions`
- `npm.cmd start`

For physical Android phone LAN testing, temporarily change `EXPO_PUBLIC_FIREBASE_EMULATOR_HOST` in `.env.local` to your laptop's LAN IP and `"host": "0.0.0.0"` on the three emulators in `firebase.json` (revert after testing).

---

## 7. Security & Rate-Limiting Notes

- **Zero client writes:** `firestore.rules` denies all client writes across every collection including the backend-only `rateLimits` collection.
- **Persistent rate limiting:** In Vercel production (`RATE_LIMIT_BACKEND=firestore`), expensive uncached TMDB calls (`tmdb_upstream`: 30/min), room creation (`10/10m`), room joins (`20/min`), deck expansion (`15/min`), room mutations (`30/min`), profile updates (`40/min`), and amortized vote submissions (`90/min`, persisted every 5th vote) are enforced across serverless instances via Firestore `rateLimits/{scope}_{uid}` docs.
- **Cached TMDB reads** hit only the zero-write in-memory sliding-window guard (`60/min`) and TTL cache.
- **ID-token verification:** Every endpoint except `GET /api/health` requires `Authorization: Bearer <Firebase ID Token>`, verified via `firebase-admin` `verifyIdToken`. The client automatically refreshes once on `401`.
- **Optional cleanup:** You can enable a free Firestore TTL policy on `rateLimits.expiresAt` in Firebase Console to keep old rate-limit documents pruned automatically.
