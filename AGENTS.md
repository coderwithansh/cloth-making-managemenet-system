# Tailor Shop Management System (TSMS) - Agent & Architecture Blueprint

## System Overview
TSMS is a production-grade, secure, and responsive web application engineered for custom tailoring boutiques. It delivers end-to-end management of custom measurements, hybrid design catalogs, order stitching pipelines, offline/UPI payment verification, multi-stage delivery, inventory movements, tailor task assignments, alterations, and accounting reports.

---

## Technical Stack & Constraints

### Backend
* **Runtime**: Node.js (v20+ / v24+), Express.js with TypeScript (`strict: true`).
* **ORM & Database**: Prisma ORM with PostgreSQL.
* **Financial Calculations**: Pure `Prisma.Decimal` / `Decimal.js` - zero floating-point arithmetic.
* **Security & Auth**: JWT (HTTP-only cookies / Bearer headers), `bcryptjs` password hashing, helmet, express-rate-limit, cors.
* **Input Validation**: Zod schema validation across all request params, queries, and bodies.
* **File Uploads**: Multer with strict MIME-type and size validation (stored securely in `backend/uploads/`).
* **Imports/Exports**: `csv-parser`, `xlsx` / `exceljs`, `pdfkit` for invoice generation.

### Frontend
* **Core**: React 18+ with Vite, React Router v6+.
* **Styling**: Tailwind CSS with custom boutique design tokens (Gold, Emerald, Slate, Wine).
* **State & Forms**: React Context API (Auth), React Hook Form with Zod resolvers.
* **Visuals & UX**: Lucide React icons, Recharts for analytics, React Hot Toast notifications.

---

## Single-Admin Architectural Rule
1. **Public Registration**: Strictly assigns role `CUSTOMER`. Any role parameter sent in requests is rejected/stripped by Zod.
2. **Database Invariant**: Admin slot constraint `adminSlot Int? @unique`. Exactly one row can have `adminSlot = 1`. Any attempt to insert a second admin fails at the PostgreSQL constraint level.
3. **Admin Initialization**: Done exclusively via secure CLI seed script (`npm run seed`) with environment variable verification (`INITIAL_ADMIN_EMAIL`, `INITIAL_ADMIN_PASSWORD`).

---

## 10-Phase Implementation Roadmap

- [x] **Phase 1: Foundation & Database Layer**
  - Project directory structure & workspace configuration
  - Dependencies setup (`backend/package.json`, `frontend/package.json`)
  - Complete normalized Prisma schema (34 models)
  - PostgreSQL connection singleton (`src/config/prisma.ts`)
  - Idempotent seed scripts (categories, subcategories, measurement templates)
  - Express server boilerplate with `/api/v1/health` and `/ready` checks
  - Verification & testing suite

- [x] **Phase 2: Authentication & Access Control**
  - Single-admin seed/initialization
  - Customer registration, login, JWT token generation & verification
  - Role-based authorization middleware (`requireAuth`, `requireAdmin`)
  - Rate limiting, password change, profile management

- [x] **Phase 3: Hybrid Catalog, Predefined Templates & Design Management**
  - Category & Subcategory CRUD with display ordering
  - Predefined Category Measurement Templates (Blouse, Suit, Lehenga)
  - Design management with SKU uniqueness, multi-image upload & pricing

- [x] **Phase 4: CSV & Excel Bulk Catalog Import Workflow**
  - Downloadable CSV & XLSX templates
  - Multi-stage upload: File validation -> Preview & error mapping -> Atomic commit
  - Error report generation & import history tracking

- [x] **Phase 5: Customer Measurements & Order Lifecycle**
  - Customer measurement profile creation with field validation
  - Immutable measurement snapshotting against order items
  - Order placement transaction: PENDING -> CONFIRMED -> CUTTING -> IN_STITCHING -> FINISHING -> QUALITY_CHECK -> READY_FOR_DELIVERY -> DELIVERED

- [x] **Phase 6: Manual UPI & Cash Payment System**
  - QR Code payment workflow with screenshot submission
  - Admin review, approval, rejection with reasons
  - Counter cash payment logging, partial payments, receipts & balance recalculation

- [x] **Phase 7: Delivery, Inventory & Stitching Operations**
  - Delivery management (Store Pickup & Home Delivery with tracking)
  - Inventory items, suppliers, purchases, and order-usage stock deductions
  - Stitching task tracking, quality check checklist, alteration request flow

- [x] **Phase 8: Invoices, Operational Expenses, Reports & Analytics**
  - Unique invoice generation with balance calculation & PDF exports
  - Operating expenses linked to suppliers or categories
  - Daily/weekly/monthly revenue, collections, expenses, and gross profit reports
  - In-app notification center & coupons system

- [x] **Phase 9: React Frontend Application**
  - Responsive boutique UI with Tailwind CSS
  - Public & Customer portal: Catalog, custom measurement builder, order tracker, payment screenshot uploader
  - Admin portal: Command center dashboard, design manager, orders Kanban, payment verifier, inventory, reports

- [x] **Phase 10: Production Hardening, Security Audit & Deployment Guide**
  - Production build pipeline (`tsc`, Vite build)
  - Automated backup & restore scripts
  - Security checklist verification and comprehensive README
