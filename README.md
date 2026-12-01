# 2T Reggae Man — Official East Africa Web Platform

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
