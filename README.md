# totwayapp

**Totway Studios** — Personal Newborn & Hospital Photography Booking, Invoice, Excel Reporting & WhatsApp Management Platform.

## Live Frontend Demo (GitHub Pages)
- **Demo URL:** https://abhinavsan221-cell.github.io/totwayapp/
- **Demo Admin Login:** `admin@totwaystudios.com` / `totway2026`

## Key Features
- **Single-Admin Private Portal** with responsive Laptop, Tablet & Hospital-Phone UX (pinned sidebar/header/bottom taskbar, camera photo upload)
- **Totway Calligraphy Signature Intro Animation** (SVG mask reveal over the Totway logo)
- **3-Step Booking Wizard** (New vs Existing Customer → Hospital, Date & Time with overlap warning → Package, Offer/Coupon or Custom Price, GST & Advance)
- **Clean A4 PDF Invoices** with configurable Indian GST (`CGST/SGST`, `IGST`, exclusive/inclusive, or GST-off)
- **Year & Monthly Wise 5-Sheet Excel (`.xlsx`) Export** (`Monthly Summary`, `Customers`, `Bookings & Invoices`, `Payments Ledger`, `Hospitals`)
- **Customers & Private External Backup Drive Links** (strictly admin-only — never printed on invoices or sent to clients)
- **Admin-Only Hospitals Directory & Shoot Analytics**
- **WhatsApp Message Composer & Templates** (manual trigger only, ready for WhatsApp Web Bridge / Official Cloud API / `wa.me`)
- **No-Code Settings** for Studio Branding, GST, Invoices, Templates, Time Slots, Payments & Theme

## Local Development
```bash
npm install
npm run dev
```

## Verification
```bash
npm run typecheck
npm test
npm run build
```

See [plan.md](./plan.md) and [architecture.md](./architecture.md) for the full phased Cloudflare Pages/Workers/D1/R2 & WhatsApp Bridge architecture.
