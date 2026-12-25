# Totway Studios — System Architecture

> **Core Principle:** One authenticated studio workspace with **Admin** and **Staff** roles, zero public customer routes, zero PDF storage bloat on R2, strictly internal Google Drive links, and 100% no-code customization from Settings.

![Totway Photography Brand Logo](C:/Users/abhin/.gemini/antigravity/brain/343db112-1d21-44df-ae2a-a3236ba805b3/.user_uploaded/media_1798130063558_a635c618.png)

---

## 1. High-Level System Architecture

The platform runs on a **TypeScript Monorepo** deployed primarily on **Cloudflare Edge** (`Pages`, `Workers`, `D1`, `R2`), paired with a lightweight **Node.js WhatsApp Web Bridge** (`Baileys`) for unofficial WhatsApp delivery — behind a pluggable `WhatsAppProvider` adapter so you can switch to **Official WhatsApp Cloud API** or **1-click `wa.me`** anytime from Settings without changing code.

```mermaid
flowchart TB
    subgraph AdminDevices["Authenticated Devices (Admin & Staff — Login Required)"]
        Laptop["Laptop / Desktop Browser\n(Admin: Full Sidebar | Staff: 3-Section Workspace)"]
        Phone["Mobile Browser at Hospital\n(Pinned Bottom Nav + Camera Upload + Zoom Lock)"]
    end

    subgraph CFEdge["Cloudflare Edge Platform"]
        Pages["Cloudflare Pages\n(React + Vite + Tailwind v4 SPA)"]
        Worker["Cloudflare Workers API\n(Hono + Auth + Role/Ownership RBAC + Logic)"]
        PDFEngine["On-the-Fly PDF Engine\n(pdf-lib inside Worker — In-Memory Only)"]
        D1[("Cloudflare D1 (SQLite)\nDrizzle ORM\nAdmins, Staff Users, Sessions,\nCustomers, Hospitals, Bookings,\nPackages, Offers, Invoices JSON,\nPayments, Settings, WA Logs")]
        R2[("Cloudflare R2 (Private Bucket)\nIMAGES ONLY\nBaby Profile Photos,\nStudio Logo, Package Images\n(NO PDFs Stored)")]
        WAAdapter["Pluggable WhatsApp Provider Adapter\n(Manual Trigger Only)"]
    end

    subgraph WhatsAppLayer["WhatsApp Delivery Options (Switchable in Settings)"]
        Bridge["Mode 1 (Active): Self-Hosted Node.js Bridge\n(Baileys WebSocket + QR Pairing)\nRuns on PC via Cloudflare Tunnel or VPS"]
        CloudAPI["Mode 2 (Future-Ready): Meta WhatsApp Cloud API\n(Direct HTTPS from Worker)"]
        WaMe["Mode 3 (Fallback): 1-Click wa.me Deep Link\n(Zero Server Required)"]
    end

    subgraph ExternalAdmin["External Admin-Only Reference"]
        GDrive["Google Drive Folders\n(Strictly Admin-Only Internal URLs\nNEVER on PDFs or WhatsApp)"]
    end

    Laptop --> Pages
    Phone --> Pages
    Pages -- "HTTPS + HttpOnly Session Cookie" --> Worker
    Worker --> D1
    Worker -- "Authenticated Proxy Only\n/api/media/:key" --> R2
    Worker --> PDFEngine
    PDFEngine -- "Fresh PDF Bytes\n(View / Download / Send)" --> Worker
    Worker --> WAAdapter

    WAAdapter -- "Signed API Key + Message + PDF Buffer" --> Bridge
    WAAdapter -- "Graph API Bearer Token" --> CloudAPI
    WAAdapter -- "Pre-filled Link" --> WaMe

    Laptop -. "Admin clicks Open Folder" .-> GDrive
    Phone -. "Admin clicks Open Folder" .-> GDrive
```

---

## 2. Strict Security, RBAC & Privacy Boundaries

Every architectural decision below enforces the exact privacy and role-isolation rules confirmed during planning:

> [!IMPORTANT]
> **Six Non-Negotiable Security & Privacy Invariants**
> 1. **Zero Public Customer Routes & Two Separate Portals:** Unauthenticated visitors only see the portal chooser (`index.html`) or the dedicated login screen on `staff.html` (Photographer Staff Portal — strictly Staff login only, zero Admin modules bundled) or `admin.html` (Super Admin Portal — strictly Super Admin login only for Revenue, Monthly Expenses, Net Profit & full management).
> 2. **Strict Role & Ownership Enforcement (RBAC):**
>    - **Frontend Demo Phase:** Single source of truth in `apps/web/src/utils/permissions.ts`, enforced in both UI and store mutations (`studioLogic.ts` + `StudioContext.tsx`). Disabled/removed staff are signed out automatically.
>    - **Phase 3 Cloudflare Worker Backend:** Every session carries `role ('admin' | 'staff')` and `staff_id`. Every Worker route runs role + ownership middleware against D1 (rejecting unauthorized routes with `403`, filtering staff `GET /api/bookings` and `GET /api/whatsapp/logs` by `created_by_id = session.staff_id`, validating `created_by_id` on `PATCH /api/bookings/:id` and `PATCH /api/hospitals/:id`, whitelisting staff-editable booking fields, blocking `status = 'cancelled'`, and blocking all `DELETE` endpoints for staff).
> 3. **R2 Stores Images Only:** Baby profile photos, studio logo, and optional package images live in a private R2 bucket served strictly via authenticated Worker route `/api/media/:key`. **No invoice PDFs are ever persisted to R2.**
> 4. **Dynamic On-the-Fly PDFs:** Immutable invoice snapshots (business info, GSTIN, customer, hospital, package, pricing, discount, CGST/SGST/IGST, payments, balance, payment instructions — without Scan-to-Pay QR or bank A/C & IFSC details) are stored in D1. `pdf-lib` generates the exact PDF in Worker memory whenever viewed, downloaded, or sent/resent via WhatsApp.
> 5. **Google Drive Links Are Strictly Studio-Only:** Stored only in D1 for the internal gallery workflow (`Customers / Name - BK001 / Complete Photoshoot`). Hard-blocked at the code & type level from PDF generators and WhatsApp template interpolation.
> 6. **Manual-Trigger-Only WhatsApp:** Messages and PDFs are auto-composed and previewed, but **never auto-dispatched in the background** — minimizing unofficial WhatsApp account restriction risk. Staff can send only for their own bookings and see connection status view-only.

### Phase 3 Worker API Route Guard Matrix

| Route Group | Admin | Staff (Server-Enforced in Worker) |
| :--- | :--- | :--- |
| `POST /api/auth/login`, `/logout`, `GET /api/auth/me` | Full (`role='admin'`) | Active `staff_users` only (`role='staff'`, `staff_id`); inactive returns `403` |
| `GET /api/dashboard/*`, `GET /api/reports/excel`, `GET /api/reports/expenses-excel` | Full | `403 Forbidden` |
| `GET/POST/PATCH/DELETE /api/expenses/*` | Full (salaries, rent, props, recurring, receipt images on R2) | `403 Forbidden` |
| `GET/POST/PATCH/DELETE /api/staff/*`, `/api/settings/*` | Full | `403 Forbidden` |
| `GET /api/customers` (directory), `POST/PATCH/DELETE /api/customers/*` | Full | `403 Forbidden` (wizard uses minimal `GET /api/customers/lookup` + inline booking creation) |
| `GET /api/bookings` | All + optional `?staff=` filter | Scoped to `WHERE COALESCE(assigned_to_id, created_by_id) = session.staff_id` |
| `POST /api/bookings` | Full (stamps `admin`, optional `assigned_to_id`) | Full wizard (server stamps `created_by_id = assigned_to_id = session.staff_id`) |
| `PATCH /api/bookings/:id` | Any booking, any allowed field + reassign | Own/assigned booking only; whitelist `{shootDate, shootTime, status != 'cancelled', babyName, babyPhotoUrl, notes, driveFolderUrl}` |
| `DELETE /api/*` (bookings, hospitals, customers, payments, packages, offers) | Full | `403 Forbidden` (Staff can never delete) |
| `GET /api/invoices/:id/pdf` | Any invoice | Own/assigned bookings only |
| `POST /api/payments` | Any booking | Own/assigned non-cancelled booking only (stamps `collected_by_id = session.staff_id`); `DELETE /api/payments/*` returns `403` |
| `GET /api/hospitals` | Full list + counts + ₹ revenue | Full list + contacts + shoot counts (**₹ revenue omitted from response**) |
| `POST /api/hospitals` | Full (stamps `admin`) | Allowed (server stamps `session.staff_id`, `session.name`) |
| `PATCH /api/hospitals/:id` | Any hospital | Own hospital only (`created_by_id === session.staff_id`) |
| `GET /api/whatsapp/status` | Full | Read-only status |
| `GET /api/whatsapp/qr`, `POST /api/whatsapp/disconnect`, `PUT /api/whatsapp/templates/*` | Full | `403 Forbidden` |
| `GET /api/whatsapp/logs` | All logs | Scoped to `WHERE created_by_id = session.staff_id` |
| `POST /api/whatsapp/preview`, `POST /api/whatsapp/send` | Any booking | Own booking only (`booking.created_by_id === session.staff_id`), stamps creator |

```mermaid
flowchart LR
    subgraph PrivateZone["Private Admin Zone (Auth Cookie Required)"]
        Profile["Customer Profile + Baby Photo (R2)"]
        HospitalDir["Admin Hospitals Directory & Analytics"]
        DriveVault["Internal Google Drive Folder Links"]
        InvoiceData["D1 Invoice Snapshot + Payments"]
    end

    subgraph ClientSafeOutput["Client-Safe Outbound Channel (Manual Click Only)"]
        PDFOut["Dynamic A4 PDF Invoice\n(Logo + Pricing + GST + UPI QR)"]
        WAOut["WhatsApp Message\n(Greeting / Invoice / Reminder)"]
    end

    InvoiceData --> PDFOut
    InvoiceData --> WAOut
    PDFOut --> WAOut
    DriveVault -. "HARD BLOCKED\nNever Exposed" .-x PDFOut
    DriveVault -. "HARD BLOCKED\nNever Exposed" .-x WAOut
    HospitalDir -. "Admin Analytics Only" .-x WAOut
```

---

## 3. Core End-to-End Booking, Dynamic PDF & WhatsApp Flow

```mermaid
sequenceDiagram
    actor Admin as Admin (Laptop / Phone)
    participant Web as React SPA (Cloudflare Pages)
    participant API as Hono API (Cloudflare Worker)
    participant D1 as Cloudflare D1
    participant R2 as Cloudflare R2 (Images Only)
    participant PDF as pdf-lib (In-Memory)
    participant Bridge as Node.js Baileys Bridge
    participant Client as Client WhatsApp

    Admin->>Web: Add Customer + Hospital + Package + Date/Time + Advance + Baby Photo
    Web->>Web: Compress baby photo client-side (WebP/JPEG <= 400KB)
    Web->>API: POST /api/media/upload (baby photo)
    API->>R2: Store private image key
    R2-->>API: imageKey
    Web->>API: POST /api/bookings (validated payload)
    API->>D1: Upsert Customer + Hospital + Create Booking + Create Advance Payment + Create Immutable Invoice Snapshot
    D1-->>API: Booking (BK001) + Invoice (TOT-2026-0001)
    API-->>Web: Booking saved + Pre-filled WhatsApp Confirmation & Invoice preview

    Note over Admin,Web: Manual Trigger Only — Admin reviews & clicks "Send on WhatsApp"
    Admin->>Web: Click "Send Invoice on WhatsApp"
    Web->>API: POST /api/whatsapp/send (bookingId, templateKey, attachInvoicePdf=true)
    API->>D1: Fetch Invoice Snapshot + Studio Settings + Logo Key
    API->>R2: Fetch Studio Logo PNG bytes
    API->>PDF: Render A4 Invoice PDF (Logo + GST + UPI QR, NO Drive Link)
    PDF-->>API: PDF Uint8Array (in memory, NOT saved to R2)
    API->>Bridge: POST /send-document (Signed Bearer Token, phone, caption, base64 PDF)
    Bridge->>Client: Deliver WhatsApp Greeting + PDF Invoice Attachment
    Bridge-->>API: Delivery ACK (messageId, timestamp)
    API->>D1: Record entry in whatsapp_logs
    API-->>Web: Sent confirmation + updated log
```

---

## 4. Cloudflare D1 Database Schema (Entity-Relationship Diagram)

Managed with **Drizzle ORM** (`drizzle-kit` SQL migrations) inside `apps/api/src/db/`.

```mermaid
erDiagram
    admins {
        text id PK
        text email UK
        text name
        text password_hash
        text password_salt
        text created_at
        text updated_at
    }

    staff_users {
        text id PK
        text email UK
        text name
        text password_hash
        text password_salt
        integer is_active
        text created_at
        text updated_at
    }

    sessions {
        text id PK
        text role
        text admin_id FK
        text staff_id FK
        text token_hash UK
        text user_agent
        text ip_address
        text expires_at
        text created_at
    }

    hospitals {
        text id PK
        text name
        text address
        text area_city
        text contact_person
        text contact_phone
        text notes
        integer is_active
        text created_by_id
        text created_by_name
        text created_at
    }

    customers {
        text id PK
        text name
        text whatsapp_number
        text alternate_phone
        text email
        text baby_name
        text baby_photo_r2_key
        text primary_hospital_id FK
        text drive_folder_url
        text notes
        text created_at
        text updated_at
    }

    packages {
        text id PK
        text name
        text slug UK
        text description
        integer original_price_paise
        integer offer_price_paise
        real gst_rate_override
        text included_services_json
        text image_r2_key
        integer is_active
        integer sort_order
        text created_at
        text updated_at
    }

    offers {
        text id PK
        text title
        text code UK
        text offer_type
        text discount_type
        integer discount_value
        text applicable_package_id FK
        text starts_at
        text expires_at
        integer max_uses
        integer current_uses
        integer is_active
        text created_at
    }

    bookings {
        text id PK
        text booking_code UK
        text customer_id FK
        text hospital_id FK
        text package_id FK
        text offer_id FK
        text shoot_date
        text shoot_time
        text status
        text baby_photo_r2_key
        text drive_folder_url
        integer original_price_paise
        integer package_offer_price_paise
        integer custom_price_override_paise
        integer discount_amount_paise
        integer taxable_amount_paise
        integer gst_enabled
        text gst_mode
        text gst_type
        real gst_rate
        integer cgst_paise
        integer sgst_paise
        integer igst_paise
        integer final_amount_paise
        integer amount_paid_paise
        integer balance_due_paise
        text payment_status
        text notes
        text created_by_id
        text created_by_name
        text assigned_to_id
        text assigned_to_name
        text created_at
        text updated_at
    }

    invoices {
        text id PK
        text invoice_number UK
        text booking_id FK
        text customer_id FK
        text issued_at
        text snapshot_json
        integer final_amount_paise
        integer amount_paid_paise
        integer balance_due_paise
        text status
        text created_at
        text updated_at
    }

    payments {
        text id PK
        text booking_id FK
        text invoice_id FK
        text customer_id FK
        integer amount_paise
        text payment_method
        text reference_no
        text payment_type
        text paid_at
        text notes
        text collected_by_id
        text collected_by_name
        text created_at
    }

    expenses {
        text id PK
        text title
        text category_id
        text category_label
        integer amount_paise
        text expense_date
        text payment_method
        text status
        integer is_recurring_monthly
        text staff_id FK
        text staff_name
        text billing_month
        text vendor_name
        text reference_no
        text receipt_r2_key
        text notes
        text created_at
        text updated_at
    }

    whatsapp_templates {
        text id PK
        text event_key UK
        text title
        text body_template
        integer attach_invoice_pdf
        integer is_active
        text updated_at
    }

    whatsapp_logs {
        text id PK
        text booking_id FK
        text customer_id FK
        text event_key
        text recipient_phone
        text message_body
        integer attached_pdf
        text provider_mode
        text status
        text provider_message_id
        text error_message
        text created_by_id
        text created_by_name
        text sent_at
    }

    app_settings {
        text key PK
        text category
        text value_json
        text updated_at
    }

    admins ||--o{ sessions : "authenticates_admin"
    staff_users ||--o{ sessions : "authenticates_staff"
    hospitals ||--o{ customers : "primary_hospital"
    hospitals ||--o{ bookings : "shoot_location"
    customers ||--o{ bookings : "books"
    packages ||--o{ bookings : "selected_package"
    packages ||--o{ offers : "package_specific"
    offers ||--o{ bookings : "applied_offer"
    bookings ||--|| invoices : "generates"
    bookings ||--o{ payments : "receives"
    invoices ||--o{ payments : "settles"
    customers ||--o{ payments : "pays"
    bookings ||--o{ whatsapp_logs : "messages"
    customers ||--o{ whatsapp_logs : "receives"
```

> [!NOTE]
> **Precision Currency Storage (`*_paise`):** All monetary fields are stored in integer **paise** (`₹9,999.00` = `999900`) to completely eliminate floating-point rounding bugs in Indian GST (`CGST 9% + SGST 9%`), percentage coupons, and partial payment balances!

---

## 5. Monorepo Project Structure

Target workspace path: `C:\Users\abhin\OneDrive\Desktop\baby`

```text
totway-studio-manager/
├── package.json                       # npm workspaces root + unified dev/build/test scripts
├── tsconfig.base.json                 # Shared strict TypeScript compiler config
├── plan.md                            # Master implementation plan (synced from approved plan)
├── architecture.md                    # System architecture & diagrams
├── packages/
│   └── shared/                        # Pure TypeScript types, Zod schemas & business math
│       ├── src/
│       │   ├── types/                 # Booking, Customer, Hospital, Package, Offer, Invoice, Settings
│       │   ├── schemas/               # Zod request/response validation schemas
│       │   ├── pricing/               # Pure GST (CGST/SGST/IGST, inc/exc), discount & balance engine
│       │   ├── whatsapp/              # Client-safe template renderer (hard-blocks driveFolderUrl)
│       │   └── constants/             # Default Totway seed packages, templates, slots & settings
│       └── tests/                     # Vitest unit tests for pricing, GST, coupons & privacy guards
├── apps/
│   ├── web/                           # Cloudflare Pages — React + Vite + Tailwind v4 SPA
│   │   ├── public/
│   │   │   └── assets/                # Totway logo (original + clean transparent PNG/SVG)
│   │   ├── src/
│   │   │   ├── styles/                # Totway design tokens (light & warm espresso dark)
│   │   │   ├── components/
│   │   │   │   ├── ui/                # Buttons, Cards, Inputs, Modals, Slide-Overs, Badges, Toasts
│   │   │   │   ├── layout/            # Laptop Collapsible Sidebar, Mobile Bottom Nav, Quick FAB
│   │   │   │   └── shared/            # BabyPhotoUploader (camera+compress), WhatsAppPreviewModal, InvoiceViewer
│   │   │   ├── features/              # Feature modules matching navigation
│   │   │   │   ├── auth/              # Admin Login page
│   │   │   │   ├── dashboard/         # KPIs, Monthly Revenue Chart, Today Schedule, Hospital Summary
│   │   │   │   ├── customers/         # Directory, Search, Profile (R2 photo + Internal Drive vault)
│   │   │   │   ├── hospitals/         # Admin-Only Hospitals Directory & Shoot Analytics
│   │   │   │   ├── bookings/          # List + Month/Week/Day Calendar + Add/Edit Wizard + Slot Warning
│   │   │   │   ├── packages/          # Package Manager + Live Pricing Calculator Preview
│   │   │   │   ├── offers/            # Coupons, Seasonal & Package Discounts Manager
│   │   │   │   ├── invoices/          # Invoice List + On-the-Fly PDF Preview/Download/WA Send
│   │   │   │   ├── payments/          # Ledger, Partial Payment Modal, Pending Balances
│   │   │   │   ├── whatsapp/          # Bridge Status, QR Pairing, Templates, Send Composer, Logs
│   │   │   │   ├── galleries/         # Internal Admin-Only Google Drive Vault Tracker
│   │   │   │   └── settings/          # 10-Tab Complete No-Code Customization Center
│   │   │   ├── services/              # Pluggable DataRepository (Mock Local Adapter -> Live API Client)
│   │   │   └── hooks/                 # Responsive viewport, theme, auth & query hooks
│   │   └── vite.config.ts
│   ├── api/                           # Cloudflare Workers — Hono + Drizzle D1 + R2 + pdf-lib
│   │   ├── wrangler.toml              # D1 binding (DB), R2 binding (MEDIA_BUCKET), vars/secrets
│   │   ├── drizzle.config.ts
│   │   ├── migrations/                # SQL migrations + Totway initial seed
│   │   └── src/
│   │       ├── index.ts               # Hono app entry, CORS, strict auth middleware
│   │       ├── db/                    # Drizzle schema + seed runner
│   │       ├── middleware/            # Session Auth, Rate Limiter, Error Handler
│   │       ├── routes/                # auth, dashboard, customers, hospitals, bookings, packages,
│   │       │                          # offers, invoices, payments, media, whatsapp, galleries, settings
│   │       ├── services/
│   │       │   ├── pdf-generator.ts   # On-the-fly A4 PDF via pdf-lib + Logo + GST + UPI QR
│   │       │   ├── whatsapp/          # WhatsAppProvider interface + BaileysBridge / CloudAPI / WaMe
│   │       │   └── auth-crypto.ts     # WebCrypto PBKDF2-SHA256 + Session hashing
│   │       └── tests/                 # Worker API integration tests
│   └── whatsapp-bridge/               # Companion Node.js Service (Unofficial WhatsApp Web via Baileys)
│       ├── package.json
│       ├── Dockerfile                 # Optional 1-click VPS / Railway / Fly.io deployment
│       └── src/
│           ├── server.ts              # Hono/Node HTTP server with shared secret auth
│           ├── baileys-client.ts      # Persistent session manager, QR generator, reconnect backoff
│           └── routes.ts              # GET /status, GET /qr, POST /send-text, POST /send-document, POST /logout
└── scripts/                           # Local dev runner & Cloudflare deploy helper scripts
```

---

## 6. Totway Editorial Design System (Inspired by `totwaystudios.com`)

Enhanced from live inspection of [totwaystudios.com](https://totwaystudios.com/) for an elevated, calm, high-contrast studio workspace:

| Token | Light Mode (Default — Totway Quiet Luxury) | Warm Dark Mode (Studio Editing) | Usage |
| :--- | :--- | :--- | :--- |
| `--background` | `#FAF8F5` (Warm Ivory Linen) | `#14100D` (Deep Espresso) | Main app canvas |
| `--sidebar` | `#F7F5F1` (Soft Alabaster) | `#1A1511` (Roasted Umber) | Desktop sidebar & mobile bottom bar |
| `--card` | `#FFFFFF` (Crisp White) | `#1F1915` (Warm Charcoal) | Elevated stat cards, tables, modals |
| `--secondary` | `#F2EEE9` (Warm Sand) | `#28201B` (Soft Mocha) | Input wells, subtle section fills, pills |
| `--border` | `#E0D9D2` (Hairline Taupe) | `#332922` (Muted Bronze Border) | 1px card & table dividers |
| `--primary` | `#A87C51` (Caramel Bronze) | `#C49A6C` (Brushed Gold-Bronze) | Primary CTAs, active nav indicators |
| `--foreground` | `#190F0A` (Deep Espresso Ink) | `#FAF8F5` (Warm Ivory) | Headings, primary data values |
| `--muted-foreground` | `#6D6059` (Warm Taupe Gray) | `#A89B92` (Soft Sand Gray) | Labels, metadata, helper text |
| `--whatsapp` | `#1FA855` / `#25D366` | `#25D366` | WhatsApp action buttons & bridge status |
| `--destructive` | `#DC2626` | `#EF4444` | Overdue balance, cancel, delete alerts |

**Typography Pairing:**
- **Display & Section Headings (`h1`–`h3`):** `"Playfair Display", Georgia, serif` — refined boutique studio elegance.
- **UI, Forms, Tables & Currency:** `"Inter", system-ui, sans-serif` with `font-variant-numeric: tabular-nums` so every `₹` amount, GST row, and balance aligns cleanly.

### Responsive Breakpoint Matrix (Laptop + Tablet + Hospital Mobile)

| Viewport | Navigation Chrome | Data Display | Hospital Quick Actions |
| :--- | :--- | :--- | :--- |
| **Desktop / Laptop (`>= 1024px`)** | Collapsible Left Sidebar (`260px` / `72px`) + Top Command Search (`Ctrl+K`) | Dense multi-column tables, 4-col KPI grid, side-by-side split panels & slide-over drawers | Header `+ New Booking` CTA + inline 1-click WhatsApp/PDF icon buttons |
| **Tablet (`768px–1023px`)** | Compact Icon Rail + slide-out drawer | 2-col KPI grid, horizontal-safe cards/tables | Sticky header CTA + modal sheets |
| **Phone (`< 768px`)** | Compact sticky header + **5-Tab Bottom Navigation Bar** (`Home`, `Bookings`, `Customers`, `Payments`, `More`) | **Adaptive stacked cards** (zero cramped horizontal tables), full-screen bottom sheets | Floating `+ Booking` FAB, **native phone camera capture** for baby photos, 1-tap Call & WhatsApp buttons, `>=44px` touch targets |
