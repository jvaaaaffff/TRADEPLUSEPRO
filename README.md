# TradePulse PRO — Global Import-Export Client & Bulk Mail Studio

Full-stack **React 19 + TypeScript + Tailwind CSS v4** frontend and **Node.js + Express + TypeScript + MongoDB (Mongoose) + Nodemailer** backend built for Import-Export businesses to analyze Excel buyer sheets, segment by country & category, and send 1,000+ personalized bulk emails with response tracking.

## Project Structure

- [`FRONTEND/`](FRONTEND) — Mobile-first & desktop React + Vite + TypeScript web application (100/100 Lighthouse Performance, Accessibility, Best Practices, SEO).
- [`BACKEND/`](BACKEND) — Express + MongoDB (Compass `localhost:27017` / Atlas) REST API with server-side deduplication, country/category aggregation, Nodemailer wave dispatch, and Vitest test suite.

## Quick Start

### 1. Backend (MongoDB + Express API)

```bash
cd BACKEND
npm install
# Configure MONGODB_URI in .env (defaults to mongodb://localhost:27017/tradepulse)
npm run dev
```

### 2. Frontend (React + Vite)

```bash
cd FRONTEND
npm install
npm run dev
```
