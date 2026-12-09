# 2T Reggae Man — Official East Africa Web Platform

## Firebase production deployment

The current site remains usable locally with the bundled catalog, while Firebase makes the artist-admin edits live. Before the first deployment:

1. Create a Firebase project, enable **Authentication / Google**, **Firestore**, **Storage**, and **Functions** (Blaze plan is required for Functions v2 / Cloud Run). In Google sign-in settings, add the deployed domain to **Authorized domains**.
2. Copy `.firebaserc.example` to `.firebaserc` and replace its project id. Add the Firebase Web App settings in `public/js/firebase-config.js`.
3. Have the artist sign in once with their Google account at `/admin`, then set that account's `admin: true` custom claim using Firebase Admin SDK or the Firebase console tooling. Only Google accounts with that claim can open the dashboard.
4. Run `npm install --prefix functions`, install the Firebase CLI, authenticate, then run `firebase deploy --only hosting,firestore:rules,storage,functions`.

The admin panel publishes the `siteContent/public` Firestore document, uploads assets to Storage, and reads incoming requests. Its rules permit public reads only for the published site content; only an `admin` claim can modify content or media. The Spark deployment intentionally excludes Cloud Functions; the two optional function definitions remain in `functions/` for a future Blaze upgrade.

Purchases do not use a payment gateway. The cart creates an order summary and opens 2T Reggae Man’s WhatsApp so customers can confirm stock, delivery, price, and payment directly. This works on Firebase Spark.

Important: add the genuine PayPal, MTN MoMo and Safaricom account details only after 2T confirms them. The site intentionally does not invent financial details.

Production-ready web application for **2T Reggae Man (Felicien Ntakirutimana)** — uniting roots reggae music & live bookings, compassionate clinical home nursing, **2T Style & Footwear** e-commerce, East Africa cultural tourism, and Peace & Love community outreach across Kenya, Rwanda, Uganda, and Tanzania/Zanzibar.

## Quick Start (Windows)

Double-click **`start-server.bat`** in the project folder.

It will:
1. Start the zero-dependency Node.js production server (`server.js`) on `http://127.0.0.1:3000`.
2. Automatically open the website in your default browser.
3. Keep the console open for live logs (press `Ctrl+C` to stop cleanly).

Or run from a terminal:
```bash
npm start
```

## Key URLs

- **Public Website:** `http://127.0.0.1:3000/`
- **Management Desk (Admin):** `http://127.0.0.1:3000/admin` (Default local PIN: `2T2026` — change via `.env` before public deployment)
- **API Health Check:** `http://127.0.0.1:3000/api/health`

## Architecture

- **`server.js`** — Zero-dependency Node.js HTTP server & REST API with:
  - Gzip compression, security headers, path-traversal protection, and rate limiting
  - Atomic JSON persistence in `data/store.json`
  - Server-side price validation for storefront orders (`POST /api/orders`)
  - Strictly non-clinical whitelisted fields for health callbacks (`POST /api/health-callbacks`)
  - HMAC-SHA256 authenticated Management Desk API (`/api/admin/*`) with CSV & JSON export
- **`data/catalog.json`** — Structured catalog for discography, fashion products, tourism experiences, milestones, shipping zones, and East Africa exchange rates (`USD`, `KES`, `RWF`, `UGX`, `TZS`).
- **`public/`** — Modular frontend:
  - `index.html` — SEO & PWA-ready 6-pillar Hub-and-Spoke storefront & portfolio
  - `admin.html` — Management Desk for viewing, updating statuses, and exporting incoming bookings, callbacks, orders, inquiries, and pledges
  - `js/audio-engine.js` — Web Audio API acoustic roots-reggae preview synthesizer (with automatic real `.mp3`/`.ogg` playback if `audioUrl` is added to `data/catalog.json`)
  - `js/app.js` — Hash routing, `localStorage` cart & preference persistence, 4-language switcher (`EN`, `SW`, `RW`, `FR`), multi-currency formatting, real checkout modal, EPK download, and API integration.

## Configuration

Copy `.env.example` to `.env` and set your own `PORT`, `ADMIN_PIN`, and `SESSION_SECRET` before deploying to a live host.

## Testing

Run the automated test suite:
```bash
npm test
```
