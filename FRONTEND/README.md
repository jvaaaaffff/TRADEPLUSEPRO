# TradePulse Mail Studio (Frontend)

Modern React + TypeScript + Tailwind CSS v4 + HTML5 application engineered for high-volume Import-Export businesses — fully responsive across **Mobile** and **Desktop** screens, and verified at **100 / 100** across Lighthouse Performance, Accessibility, Best Practices, and SEO.

## Mobile & Desktop Experience

- **Mobile App Layout (`< lg`):** Sticky compact Top Bar with active company switcher, fixed 6-tab **Bottom Navigation Dock** (`Home`, `Upload`, `Buyers`, `Mail`, `Inbox`, `Firm`), touch-friendly **Mobile Buyer Cards** with stacked inline editing, and Gmail-style mobile **Back to Inbox Threads** navigation.
- **Desktop Workspace (`>= lg`):** Persistent `w-72` left navigation sidebar, multi-column analytics, and full sortable spreadsheet table.

## Pages & Features

1. **Trade Dashboard (`Trade Dashboard`)** — Overview KPIs, **Buyer Response Rate %**, country distribution bars, and clickable campaign history with 1-click **Reuse This Campaign**.
2. **Upload Any File & Country Percentage (`Upload Files & %`)** — Drag & drop **Excel (`.xlsx`, `.xls`, `.ods`), PDF (`.pdf`), Word (`.docx`, `.doc`), `.csv`, `.txt`, `.rtf`, or `.json`**, smart duplicate merging, **IndexedDB** storage for 1,000–50,000+ buyers, and **Country-Wise / Category-Wise %** breakdown.
3. **Buyers Data & Live Editor (`Buyers Data`)** — Dedicated buyer workspace with mobile cards / desktop spreadsheet, sorting, pagination (`25 / 50 / 100 / 250`), inline editing, bulk cleanup, WhatsApp links, and `.xlsx` export.
4. **1,000+ Safe Wave Mail Composer (`1-Click Mail Blast`)** — Safe wave splitting (`50 / 100 / 250`), skip-already-mailed protection, custom templates, smart personalization tags, and Pause/Resume dispatch tracking.
5. **Connected Gmail-Style Inbox (`Connected Inbox`)** — Connect via **Live Google Gmail OAuth 2.0** or **Demo Sync**, calculate overall and country-wise response rates, and reply inline.

## Run Locally

```bash
cd FRONTEND
npm install
npm run dev
```
