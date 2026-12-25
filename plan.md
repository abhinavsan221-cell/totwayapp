# Implementation Plan — Totway Studios Business Management Platform

## Goal Description

Build a **personal, strictly authenticated business management web application** for **Totway Studios** with two roles — **Admin** (full studio control) and **Staff** (scoped field/hospital workspace) — to run the complete newborn & hospital photography workflow in one place on both **laptop and phone**:

> **Add Customer & Hospital → Select Package / Custom Price & GST → Save Booking → Generate Dynamic PDF Invoice → Trigger WhatsApp Greeting & PDF Delivery → Track Partial Payments → Attach Internal Google Drive Gallery Link → Export Year & Month Excel Reports.**

Every business rule — packages, pricing, offers, coupons, GST (`CGST/SGST`, `IGST`, inclusive/exclusive, or disabled), invoice numbering & payment instructions, WhatsApp templates & provider mode, booking time slots, staff accounts, and studio branding — is **100% configurable from Settings with zero code changes**.

Full system diagrams, database ER schema, role-based access rules, and visual design tokens are documented in [architecture.md](file:///C:/Users/abhin/OneDrive/Desktop/baby/architecture.md).

---

## User Review Required

> [!IMPORTANT]
> **Confirmed Decisions Locked From Our Design Interview**
> Please verify these core architectural commitments before we begin Phase 1:
> 1. **Execution Order:**
>    - **Phase 1:** Scaffold monorepo + create specialist subagents + build the **complete interactive Frontend** (all 11 modules, laptop + phone responsive, Totway editorial theme, backed by a rich local state adapter so every screen works immediately).
>    - **Phase 2:** **Frontend Refinement Checkpoint** — visually verify on laptop & phone, gather your feedback, and refine UI/UX until you love it.
>    - **Phase 3:** Build **Cloudflare Backend** (`Hono` Workers API, `Drizzle` D1 database, private `R2` image proxy, on-the-fly `pdf-lib` PDF generator) + **Node.js Baileys WhatsApp Bridge** and connect Frontend to live APIs.
>    - **Phase 4:** **Logic Fixing, Unit/Integration Tests & End-to-End Verification**.
>    - **Phase 5:** **Cloudflare Production Deployment** (`Pages`, `Workers`, `D1`, `R2`) + WhatsApp Bridge setup.
> 2. **R2 Storage Rule:** Cloudflare R2 stores **images only** (baby profile photos, studio logo, optional package images) behind private Admin authentication. **No PDFs are saved on R2** — invoice snapshots live in D1 and exact PDFs are generated dynamically on-the-fly in Cloudflare Workers for viewing, downloading, and WhatsApp delivery.
> 3. **Strict Privacy & Google Drive Rule:** Zero public customer routes. Customer **Google Drive photoshoot folder links** are **strictly internal studio-only** — never shown on PDF invoices and never sent to clients via WhatsApp.
> 4. **Role-Based Access Control (Admin + Staff Field App):** Single login page with an **Admin | Staff** toggle. Admin manages multiple staff accounts, monitors per-staff shoot performance & revenue, and assigns/reassigns shoots from the dedicated **Team & Staff** hub (and `Settings → Staff`). Staff receive a dedicated hospital field-app workspace (**Staff Home** with Today's Shoots & 3 quick action tiles, **My Bookings**, **Hospitals**, **WhatsApp**, plus Profile/Sign Out) where they can create bookings (full 3-step wizard), view/edit only their own or Admin-assigned bookings (including 1-tap Call, 1-tap WhatsApp, quick baby photo camera upload, and collecting balance payments at the hospital), view hospital contacts/addresses/shoot counts (**with hospital ₹ revenue hidden**), add/edit their own hospitals, and use 1-tap quick-send WhatsApp cards (connection status view-only, own send history only). **Staff can never cancel bookings, alter price/package/GST, reassign shoots, view hospital revenue, export Excel, or delete anything.**
> 5. **WhatsApp Hybrid Adapter (Manual Trigger Only):** Starts with the **unofficial Node.js Baileys WhatsApp Web Bridge** (QR pairing in Admin UI, text + PDF attachment) with **Manual Trigger Only** (auto-fills message + PDF, sends only when clicked), and supports 1-click switching in Settings to **Official WhatsApp Cloud API** or **`wa.me` fallback**.
> 6. **Theme & Branding:** Enhanced modern editorial version of [totwaystudios.com](https://totwaystudios.com/) (`#FAF8F5` ivory linen, `#A87C51` caramel bronze, `#190F0A` deep espresso, `Playfair Display` + `Inter`, plus Warm Dark Mode) featuring the clean **Totway** monogram logo (with `"PHOTOGRAPHY"` removed), SVG calligraphy intro animation, pinned shell layout, native-app zoom lock, Quiet Luxury page transitions, and 6 pre-seeded customizable starter packages.

> [!WARNING]
> **Unofficial WhatsApp Hosting Note (For Phase 5 Deployment)**
> Because Cloudflare Workers are stateless serverless functions, the **Node.js Baileys WhatsApp Bridge** (`apps/whatsapp-bridge`) must run as a persistent Node.js process either on your own PC (exposed securely to your Worker via a free Cloudflare Tunnel) or on a tiny Node host (Railway / Render / Fly.io / Oracle Free Tier). Whenever you switch to **Official WhatsApp Cloud API** in Settings, zero companion server is needed.

---

## Specialist Agent Team Roster

Upon your approval, we will define and coordinate **5 dedicated specialist subagents** (orchestrated by the Main Architect Agent):

| Agent Name | Role & Specialty | Owned Scope |
| :--- | :--- | :--- |
| **`frontend-designer`** | Frontend Design & UI Architecture | Totway design system (`totwaystudios.com` tokens, light/dark themes, typography, Totway logo), reusable UI primitives, Dashboard charts, Invoice HTML preview, all 11 feature screens & smooth interactions. |
| **`responsive-ui-specialist`** | Responsive Laptop & Phone Agent | Mobile-first hospital UX (`375px`–`430px`), tablet (`768px`), laptop (`1280px`–`1440px`), bottom 5-tab mobile navigation + drawer, floating `+ Booking` FAB, phone camera baby-photo capture + client compression, adaptive card-vs-table layouts, `>=44px` touch targets, and multi-viewport visual audits. |
| **`backend-cloudflare-engineer`** | Backend, API, D1, R2 & PDF Engine | `apps/api` (Hono on Cloudflare Workers), Drizzle ORM D1 schema/migrations/seeder, PBKDF2 Auth + D1 sessions + brute-force rate limit, private R2 image-only proxy, on-the-fly `pdf-lib` A4 PDF generator (Logo + CGST/SGST/IGST + UPI QR), all REST endpoints. |
| **`whatsapp-bridge-engineer`** | WhatsApp Automation & Bridge Agent | `apps/whatsapp-bridge` (Node.js + Baileys QR pairing, persistent session, send text & PDF attachment, secured API key) + `apps/api` pluggable `WhatsAppProvider` adapter (Bridge / Official Meta Cloud API / `wa.me` fallback) + strict Manual Trigger Only & Drive-link privacy enforcement. |
| **`logic-qa-auditor`** | Logic Fixing & Verification Agent | Pure business math & edge-case verification (Indian GST inclusive/exclusive, CGST/SGST vs IGST, percentage/fixed coupons, custom price overrides, multi-payment balance sync), security audits (zero public leaks, zero Drive-link leaks, zero R2 PDFs), Vitest unit/API tests, TypeScript & build bug fixes. |

---

## Role Permission Matrix (Admin vs. Staff)

| Area | Admin | Staff |
| :--- | :--- | :--- |
| Admin Dashboard, Customers page, Packages & Offers, Invoices & Payments ledger, **Expense Tracker**, Team Hub, Settings, Excel Export | Full access | Hidden / blocked (`403` in Phase 3 API) |
| Staff Field Home (`Today's Shoots`, 3 quick action tiles, pending balance strip) | Admin Dashboard | Dedicated Staff Home landing tab |
| New booking (full 3-step wizard: custom price, coupons, advance, existing customers, Drive link) | Yes + Assign to Staff | Yes (assigned to self) |
| View bookings (List & Calendar) | All + `By`/`Assigned` badge + Team filter | **Own & Admin-assigned bookings only** (`My Bookings`) |
| Edit booking (`shootDate`, `shootTime`, `babyName`, quick `babyPhotoUrl`, `notes`, `driveFolderUrl`) | Any | **Own & assigned bookings only** |
| Booking status changes | All statuses | **Own & assigned only; `Cancelled` blocked** |
| Collect / record balance payment at hospital | Any booking | **Own & assigned non-cancelled bookings** (cannot delete) |
| Change package, price, GST, assign/reassign staff, cancel booking | Yes | **No (Admin only)** |
| Delete booking, hospital, customer, payment, or package | Yes | **Never** |
| View/Download invoice PDF | Any booking | **Own & assigned bookings only** |
| Hospitals: view directory, contacts, addresses & shoot counts | Full list + **₹ revenue** | Full list + shoot counts (**₹ revenue hidden**; expanded view shows own shoots only) |
| Hospitals: add / edit | Any + `Created by` badge | Add any; edit **own hospitals only** |
| WhatsApp: 1-tap quick-send cards + invoice PDF | Any booking | **Own & assigned bookings only** |
| WhatsApp: QR pairing, disconnect, simulate, template editing | Yes | **No (connection status view-only)** |
| WhatsApp: message history | All + `Created by` badge | **Own sends only** |
| Team & Staff hub (accounts, per-staff performance, revenue, dispatch board, 1-click "View Their Bookings") | Yes (`Team & Staff` + `Settings`) | No |
| Excel export (6 sheets, Year & Month wise + dedicated 4-sheet Expenses Excel) | Full + `Created By`, `Assigned To`, `Expenses` & `Net Profit` | Hidden / blocked |

---

## Proposed Changes (Phased Execution Blueprint)

Target project directory: `C:\Users\abhin\OneDrive\Desktop\baby`

---

### Phase 1: Workspace Foundation, Shared Domain Engine & Complete Interactive Frontend

#### [NEW] Root Monorepo & Documentation
- `package.json`, `tsconfig.base.json`, `.gitignore`
- `plan.md` & `architecture.md` (synced into project root for reference)
- `apps/web/public/assets/totway-logo.png` (user's uploaded logo) + `apps/web/public/assets/totway-logo-transparent.png` (transparent ink-only version cleanly extracted for white PDFs & light surfaces) + `totway-logo-light.png` (inverted white ink for dark mode)

#### [NEW] `packages/shared` (Single Source of Truth for Frontend & Backend)
- `src/types/index.ts` — Strongly typed models for `Customer`, `Hospital`, `Package`, `Offer`, `Booking`, `Invoice`, `InvoiceSnapshot`, `Payment`, `WhatsAppTemplate`, `WhatsAppLog`, `AppSettings`.
- `src/pricing/calculator.ts` — Pure integer-paise pricing & GST engine:
  - Price resolution order: `Original Price` → `Package Offer Price` → optional `Coupon / Offer Discount` (`fixed` or `percentage` with expiry/package/usage check) → optional `Custom Negotiated Price Override` (does not alter base package).
  - GST engine: Supports `disabled (0%)`, `exclusive` (adds GST on top), `inclusive` (back-calculates taxable value + GST), and splits into `CGST + SGST` (50/50) or `IGST` (100%).
  - Balance engine: `balanceDue = max(0, finalAmount - sum(payments))`, auto-derives `unpaid | partial | paid`.
- `src/whatsapp/renderer.ts` — Safe variable interpolator with an explicit allow-list (`customerName`, `bookingId`, `packageName`, `hospitalName`, `shootDate`, `shootTime`, `finalAmount`, `advancePaid`, `balanceDue`, `businessName`, `upiId`, etc.). **Explicitly excludes `driveFolderUrl` by type & runtime guard.**
- `src/constants/totway-seed.ts` — Pre-seeded Totway Photography defaults:
  - 6 starter packages (e.g., *Hospital First Moments Mini*, *Newborn Essential Classic*, *Newborn Signature Wrapped*, *Newborn Royal Deluxe*, *Milestone Magic Session*, *Maternity & Newborn Combo*) — 100% editable/deletable in UI.
  - 6 client-safe WhatsApp templates (`booking_confirmation`, `invoice_delivery`, `payment_confirmation`, `shoot_reminder`, `gallery_ready`, `payment_reminder`).
  - Default time slots (`09:30 AM`, `11:30 AM`, `02:00 PM`, `04:00 PM`, `06:00 PM`), GST config (`18%` CGST+SGST, SAC `998386`, toggleable off), Invoice prefix (`TOT-2026-`).

#### [NEW] `apps/web` — Complete Frontend Application (`frontend-designer` + `responsive-ui-specialist`)
Built against a clean `DataRepository` interface (`src/services/repository.ts`) with a **Phase-1 Interactive Local Repository** (persisted in `localStorage` with instant Totway defaults & sample toggle) so every workflow — creating bookings, uploading baby photos, calculating GST/offers, previewing invoices, managing hospitals, configuring Settings — works interactively during Frontend Refinement before swapping in the live Cloudflare Workers HTTP client in Phase 3!

- **Navigation & Responsive Shell:**
  - `src/components/layout/AppShell.tsx` — Laptop collapsible sidebar (`260px` / `72px`) with Totway logo, search trigger (`Ctrl+K`), Dark/Light theme toggle, and 11 navigation items:
    1. `Dashboard`
    2. `Bookings` (List + Calendar)
    3. `Customers`
    4. `Hospitals` *(Admin-Only Directory & Analytics)*
    5. `Packages`
    6. `Offers & Discounts`
    7. `Invoices`
    8. `Payments`
    9. `WhatsApp`
    10. `Photoshoot Galleries` *(Internal Admin Drive Vault)*
    11. `Settings` *(10-Tab No-Code Config Center)*
  - `src/components/layout/MobileNav.tsx` — Sticky compact mobile header, 5-tab Bottom Navigation Bar, "More" bottom sheet, and floating `+ New Booking` FAB for hospital use.
- **Key Interactive Modules:**
  - **Login Page (`features/auth`)**: Editorial split-panel studio login with Totway logo & clean form validation.
  - **Admin Dashboard (`features/dashboard`)**: 7 KPI cards (Total Customers, Total Bookings, Today's Bookings, Upcoming, Completed, Total Revenue, Pending Payments), Recharts Monthly Revenue & Pending chart, Today's Schedule with 1-click WhatsApp Reminder modal, Admin-Only Top Hospitals summary widget, Recent Customers & Pending Payments quick actions.
  - **Bookings & Calendar (`features/bookings`)**: Full Add/Edit Booking drawer/page with inline Customer & Hospital quick-create, live pricing/coupon/custom-override/GST calculator, configurable time-slot chips + custom time + **soft double-booking overlap warning banner**, phone camera baby photo capture + client-side compression, Month/Week/Day visual calendar, and instant post-save actions (`Preview/Download Invoice` + `Send on WhatsApp`).
  - **Customers (`features/customers`)**: Instant search by name, phone, booking ID, or hospital; rich profile view showing baby photo, hospital details, **Internal Admin-Only Google Drive link card** (with clear "Admin Only — Never Shared" lock badge), repeat bookings list, invoices, payments, and WhatsApp log.
  - **Hospitals (`features/hospitals`)**: Strictly admin-only hospital list & analytics — total shoots per hospital, shoot dates timeline, linked customers, revenue per hospital, add/edit hospital details.
  - **Packages & Offers (`features/packages`, `features/offers`)**: Visual package cards with original/offer price, discount badge, included services editor, active toggle, optional package image; Offer/Coupon manager with Fixed/Percentage, seasonal dates, package targeting, and usage count.
  - **Invoices & Payments (`features/invoices`, `features/payments`)**: Rich A4 print/preview matching the exact `pdf-lib` layout (Totway logo, GST breakdown, optional UPI QR, zero Drive link!), download/print button, "Send/Resend on WhatsApp" manual trigger; full Payments ledger with multi-installment partial payment recording and Pending Payments filter.
  - **WhatsApp Hub (`features/whatsapp`)**: Connection status card, Live QR Pairing panel (for Baileys bridge), Active Mode indicator (`Bridge` / `Official Cloud API` / `wa.me`), Manual Compose & Send Modal (always lets you preview/edit message & toggle PDF invoice attachment before clicking Send), and searchable Message History Log.
  - **Photoshoot Galleries (`features/galleries`)**: Admin-only Google Drive folder directory (`Customers / Name - BK001 / Complete Photoshoot`), missing-link filter, quick paste/save URL, 1-click Open in Drive.
  - **Settings (`features/settings`)**: Full 10-tab no-code control center (Business & Logo, Packages defaults, Pricing rules, GST & Tax, Invoice Design, WhatsApp Provider & 6 Templates, Booking Slots & Rules, Payments & UPI QR, R2/Drive Storage info, Admin Security & Theme).

---

### Phase 2: Frontend Refinement Checkpoint (Interactive Review)

1. Start local Vite dev server and visually inspect every core screen across **Laptop (`1440×900`)** and **Phone (`390×844`)** viewports.
2. Verify responsive cards, bottom navigation, forms, charts, dark mode, Totway branding, and invoice visual fidelity.
3. Pause and present the working frontend preview to you for design/UX refinements before building the backend!

---

### Phase 3: Cloudflare Backend, D1/R2, Dynamic PDF & WhatsApp Bridge

#### [NEW] `apps/api` — Cloudflare Workers Backend (`backend-cloudflare-engineer`)
- **Database (`src/db/`)**: Drizzle ORM schema matching `architecture.md`, initial SQL migrations (`0001_init.sql`), and idempotent Totway first-run seeder (`0002_seed_totway.sql`).
- **Authentication, Roles & Security (`src/middleware/auth.ts`, `src/middleware/rbac.ts`, `src/routes/auth.ts`, `src/routes/staff.ts`)**:
  - Multi-role `PBKDF2-SHA256` (100,000 iterations, random 16-byte salt) password verification using WebCrypto for both `admins` and active `staff_users`.
  - Cryptographic session token stored hashed in D1 `sessions` with explicit `role` (`'admin' | 'staff'`) and `staff_id` claims, issued via `HttpOnly`, `SameSite=Lax`, `Secure` cookie.
  - Inactive or deleted staff accounts are rejected immediately on login and invalidated on every authenticated API request.
  - Login brute-force rate limiter (per-IP / email cooldown) + `POST /api/auth/change-password` + `POST /api/auth/logout-all`.
  - Global auth + RBAC middleware ensuring **zero public routes** exist beyond `/api/auth/login` and `/api/health`, with strict per-route role and resource-ownership enforcement:
    - **Admin-only (`403` for Staff):** `/api/dashboard/*`, `/api/customers` (full directory & mutations), `/api/packages/*` (write), `/api/offers/*` (write), `/api/payments/*` (later payments & delete), `/api/expenses/*`, `/api/invoices` (list all), `/api/reports/excel`, `/api/reports/expenses-excel`, `/api/settings/*`, `/api/staff/*`, `/api/whatsapp/qr`, `/api/whatsapp/disconnect`, `/api/whatsapp/templates` (write), and all `DELETE` endpoints.
    - **Staff-permitted (server-verified ownership + field whitelisting):**
      - `GET /api/customers/lookup`, `GET /api/packages?active=1`, `GET /api/offers?active=1` (read-only wizard lookups).
      - `GET /api/bookings` (filtered by `WHERE created_by_id = session.staff_id`), `POST /api/bookings` (server stamps `created_by_id` and `created_by_name`), `PATCH /api/bookings/:id` (verifies `booking.created_by_id === session.staff_id`, whitelists only `shootDate`, `shootTime`, `status !== 'cancelled'`, `babyName`, `babyPhotoUrl`, `notes`, `driveFolderUrl`).
      - `GET /api/invoices/:id/pdf` (verifies booking ownership for staff).
      - `GET /api/hospitals` (full directory + shoot counts/revenue), `POST /api/hospitals` (server stamps creator), `PATCH /api/hospitals/:id` (verifies `hospital.created_by_id === session.staff_id`).
      - `GET /api/whatsapp/status` (read-only), `GET /api/whatsapp/logs` (filtered by `created_by_id = session.staff_id`), `POST /api/whatsapp/preview` & `POST /api/whatsapp/send` (verifies booking ownership and stamps creator).
- **Private R2 Image-Only Proxy (`src/routes/media.ts`)**:
  - `POST /api/media/upload` — Validates MIME (`image/jpeg`, `image/png`, `image/webp` ONLY — explicitly rejects PDFs and arbitrary files!), size limit (`<= 5MB`), stores under `baby-photos/`, `logos/`, or `packages/`.
  - `GET /api/media/:folder/:filename` — Streams private R2 image only to authenticated Admin sessions with private cache headers.
- **Full REST API Routes (`src/routes/*.ts`)**:
  - `/api/dashboard/summary` — KPIs, monthly revenue time series, today/upcoming bookings, hospital summary, pending payments.
  - `/api/customers` — CRUD, search (`q` across name/phone/bookingCode/hospital), detailed profile aggregation.
  - `/api/hospitals` — Admin-only CRUD + hospital-wise shoot counts, dates, customers & revenue analytics.
  - `/api/packages` & `/api/offers` — Full CRUD + coupon validation endpoint (`/api/offers/validate`).
  - `/api/bookings` — CRUD, calendar date-range query, soft time-slot conflict check, atomic creation of booking + initial advance payment + immutable invoice snapshot.
  - `/api/payments` — Record partial/full payment, delete/void payment, atomically recalculate booking & invoice `amountPaid`, `balanceDue`, and `paymentStatus`.
  - `/api/invoices` — List/get invoices + `GET /api/invoices/:id/pdf` (generates fresh A4 PDF on-the-fly in memory, never writes to R2!).
  - `/api/galleries` — Internal admin-only Drive folder tracker & inline link updates.
  - `/api/settings` — Read/update all 10 settings categories + WhatsApp templates.
- **Dynamic On-the-Fly PDF Generator (`src/services/pdf-generator.ts`)**:
  - Uses `pdf-lib` inside Cloudflare Workers (zero browser/Chromium dependency!).
  - Embeds studio logo fetched from R2 (or bundled Totway default), invoice header & number, business GSTIN/address, customer & hospital details, package & included services, itemized original price, discount/coupon, CGST+SGST or IGST lines (omitted cleanly when GST disabled), grand total, advance paid, subsequent payments summary, remaining balance due, and clean payment instructions (without Scan-to-Pay QR or full bank A/C & IFSC details).
  - **Hard guarantee:** Never reads or prints `driveFolderUrl`.

#### [NEW] `apps/whatsapp-bridge` & Worker WhatsApp Adapter (`whatsapp-bridge-engineer`)
- **Node.js Baileys Bridge (`apps/whatsapp-bridge/`)**:
  - Uses `@whiskeysockets/baileys` with persistent local auth folder (`auth_state/`), automatic exponential-backoff reconnect, and QR code event emitter.
  - Secured REST API (requires `X-Bridge-Secret` header matching Worker secret):
    - `GET /status` — `{ state: "connected" | "qr_ready" | "connecting" | "disconnected", phone, pushName }`
    - `GET /qr` — Live QR data URL for scanning directly inside your Admin UI
    - `POST /send-text` — Normalizes Indian `+91` phone numbers & dispatches text message
    - `POST /send-document` — Dispatches dynamically generated PDF buffer with filename (e.g., `Totway-Invoice-TOT-2026-0001.pdf`) & personalized caption
    - `POST /logout` — Safely disconnects & clears WhatsApp Web session
  - Includes `Dockerfile` + README for running locally via Cloudflare Tunnel or deploying on any small Node VPS.
- **Worker WhatsApp Adapter (`apps/api/src/services/whatsapp/`)**:
  - `WhatsAppProvider` interface with 3 implementations switchable in Settings:
    1. `BaileysBridgeProvider` (Active default — forwards text + on-the-fly PDF bytes to Bridge)
    2. `MetaCloudApiProvider` (Uploads PDF buffer to Meta Media API + sends template/document via Graph API)
    3. `WaMeFallbackProvider` (Returns safe `https://wa.me/91...?text=...` URL for 1-click browser/app open)
  - `POST /api/whatsapp/preview` (renders template without sending) & `POST /api/whatsapp/send` (manual trigger only — renders/uses admin-edited message, optionally generates fresh PDF in memory, sends via active provider, logs result in `whatsapp_logs`).

#### [MODIFY] `apps/web/src/services/`
- Swap `DataRepository` from Phase-1 Local Mock Adapter to `ApiRepository` calling live `/api/*` endpoints with cookie credentials & error handling.

---

### Phase 4: Logic Fixing, Security Audit & End-to-End Verification (`logic-qa-auditor`)

- Comprehensive audit of all business math, security invariants, edge cases, responsive layouts, and TypeScript builds.
- Fix every discovered defect before marking ready for deployment.

---

### Phase 5: Deployment to Cloudflare & Live Handover

- Configure production `wrangler.toml`, create Cloudflare D1 database + apply production migrations + create private Cloudflare R2 bucket, set Worker secrets (`SESSION_SECRET`, `BRIDGE_SECRET`, initial admin credentials), deploy Worker API (`wrangler deploy`), and deploy Frontend to Cloudflare Pages (`wrangler pages deploy`), plus walk through starting & QR-pairing the WhatsApp Bridge!

---

## Verification Plan

### Automated Tests
1. **Shared Business Logic & Privacy Unit Tests (`packages/shared`)**:
   ```powershell
   npm test --workspace=packages/shared
   ```
   - Tests Indian GST exclusive & inclusive math, CGST+SGST 50/50 split vs IGST, GST-disabled 0% bills, paise rounding accuracy, percentage & fixed coupons, expiry/package eligibility, individual custom price overrides, multi-payment balance calculation, and asserts `driveFolderUrl` can NEVER be rendered into WhatsApp messages.
2. **Backend API & Dynamic PDF Integration Tests (`apps/api`)**:
   ```powershell
   npm test --workspace=apps/api
   ```
   - Tests Auth login/logout/rate-limit, unauthenticated 401 enforcement on all routes & `/api/media/*`, R2 upload rejection of PDFs (images only!), booking + advance + invoice atomic creation, dynamic `pdf-lib` PDF generation (valid `%PDF-` header, zero R2 PDF writes), partial payment balance recalculation, and WhatsApp manual-send logging.
3. **Full Monorepo Typecheck & Production Build**:
   ```powershell
   npm run typecheck; npm run build
   ```

### Manual & Visual Browser Verification
1. **Phase 2 Frontend Verification (Desktop `1440×900` & Phone `390×844`)**:
   - Inspect Login, Dashboard, Bookings (List + Calendar + Soft Overlap Warning), Customers Profile (Baby photo + Internal Admin-Only Drive Vault), Admin-Only Hospitals Analytics, Packages, Offers, Invoice Preview, Payments, WhatsApp Hub, and all 10 Settings tabs in both Light and Dark themes.
2. **Phase 4 Live End-to-End Walkthrough (Wrangler Local D1/R2 + Vite + WhatsApp Bridge)**:
   - Log in as Admin → Add Hospital & Customer with Baby Photo (saved to local R2) → Create Booking with Package + Coupon + Advance → Download dynamic on-the-fly PDF (verify Totway logo, GST breakdown, UPI QR, zero Drive link, zero PDFs in R2) → Pair WhatsApp Bridge via QR in UI & manually trigger WhatsApp Invoice delivery → Record final balance payment → Confirm Dashboard revenue & pending payments update accurately.
