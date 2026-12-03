# TradePulse Mail Studio — Backend API (Node.js + Express + TypeScript + MongoDB)

Production-ready REST API powering MongoDB persistence (local **MongoDB Compass `localhost:27017`** or **MongoDB Atlas**), server-side Excel deduplication, country/category aggregation pipelines, Nodemailer wave sending, and response-rate tracking.

## Quick Start

1. Ensure MongoDB is running locally on `mongodb://localhost:27017/tradepulse` (or update `MONGODB_URI` in `BACKEND/.env` with your MongoDB Atlas SRV URI).
2. Install & start in development mode:

```bash
cd BACKEND
npm install
npm run dev
```

3. Verify health & MongoDB status:
   - Open `http://localhost:5000/api/health`

## Production Build & Tests

```bash
npm run typecheck
npm run build
npm test
npm start
```

## MongoDB Collections Created

- `clients` — Normalized international buyers with `dedupKey`, `country`, `categories[]`, `emailValid` indexes.
- `sender_companies` — Your Import-Export sender company profiles & signatures.
- `email_templates` — Saved custom email templates.
- `campaigns` — Bulk wave dispatch history & recipient logs.
- `mail_threads` — Unified inbox threads & buyer reply tracking.
