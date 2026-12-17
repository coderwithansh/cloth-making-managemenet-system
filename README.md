# Tailor Shop Management System (TSMS)

A production-grade, secure, and responsive web application engineered for custom tailoring boutiques. It delivers end-to-end management of custom measurements, hybrid design catalogs, order stitching pipelines, manual UPI/cash payment verification, multi-stage delivery, inventory movements, tailor task assignments, alterations, and accounting reports.

---

## 🌟 Key Highlights & Architectural Strengths

* **Single-Admin Invariant**: Public registration strictly accepts customer signups. The shop administrator slot is enforced via PostgreSQL partial unique constraints (`adminSlot = 1`) and provisioned exclusively through secure CLI seeding.
* **Hybrid Catalog & Bulk Ingestion**: Support for standard and bespoke apparel, predefined measurement templates, and bulk CSV/XLSX catalog import with two-stage validation and preview.
* **Measurement Snapshotting**: Order items carry immutable JSON snapshots of customer measurements taken at the time of order creation, safeguarding historical records.
* **8-Stage Order Lifecycle**:
  `PENDING` ➔ `CONFIRMED` ➔ `CUTTING` ➔ `IN_STITCHING` ➔ `FINISHING` ➔ `QUALITY_CHECK` ➔ `READY_FOR_DELIVERY` ➔ `DELIVERED`
* **Zero-Gateway Financial Control**: Manual UPI QR code workflow with payment screenshot verification + in-store cash logging with Decimal.js precision and real-time balance calculations.
* **Comprehensive Boutique Operations**: Tailor task assignment, quality inspection checklists, alteration ticketing, inventory stock movements (Fabrics, Lining, Trims), PDF invoice generation, and financial analytics.

---

## 🛠️ Technology Stack

| Layer | Technologies |
|---|---|
| **Backend Runtime** | Node.js (v20+ / v22+), Express.js, TypeScript (`strict: true`) |
| **Database & ORM** | PostgreSQL 16, Prisma ORM (34 normalized models) |
| **Security & Auth** | JWT (HTTP-only cookies / Bearer), bcryptjs, Helmet, express-rate-limit, CORS |
| **Validation & Uploads**| Zod schema validation, Multer with MIME & 5MB cap verification |
| **Financial Ledger** | Decimal.js & Prisma.Decimal (zero floating-point arithmetic) |
| **Imports/Exports** | `csv-parser`, `xlsx`, `pdfkit` |
| **Frontend** | React 18, Vite, React Router v6, Tailwind CSS |
| **State & Forms** | Context API (Auth), React Hook Form, Zod resolvers, Lucide React, Recharts |

---

## 📂 Project Architecture

```text
master/
├── backend/                  # Express + TypeScript + Prisma ORM
│   ├── prisma/
│   │   ├── schema.prisma     # 34 normalized relational models
│   │   └── seed.ts           # Idempotent database seeder (Categories, Templates, Admin)
│   ├── src/
│   │   ├── config/           # Database singleton, environment variables
│   │   ├── middleware/       # JWT auth, single-admin guard, error handler, rate limits
│   │   ├── modules/          # Domain-driven modules (Auth, Catalog, Orders, Payments, etc.)
│   │   └── utils/            # Decimal helpers, PDF invoice generator
│   └── tests/                # 126 automated Vitest integration tests (8 test suites)
├── frontend/                 # React 18 + Vite + Tailwind CSS
│   ├── src/
│   │   ├── api/              # Axios HTTP client with interceptors
│   │   ├── components/       # Shared UI design system (Card, Modal, StatusPill, Table)
│   │   ├── contexts/         # Authentication Context (JWT persistence & user roles)
│   │   ├── pages/
│   │   │   ├── admin/        # Admin portal (Dashboard, Orders Kanban, Payments, Designs, Inventory, Reports)
│   │   │   ├── auth/         # Login & Register views
│   │   │   └── customer/     # Customer portal (Catalog, Measurements, My Orders, Payments)
│   │   └── App.jsx           # Lazy-loaded router with route guards
├── docs/                     # Technical specifications, API docs, DB schema, security guide
├── scripts/                  # Automated backup, restore, and build pipeline scripts
├── docker-compose.yml        # PostgreSQL container configuration
├── AGENTS.md                 # 10-Phase implementation blueprint and progress tracker
└── README.md                 # System overview and deployment guide
```

---

## 🚀 Quickstart & Development Setup

### 1. Prerequisites
- **Node.js**: v20 or v22 LTS
- **PostgreSQL**: v14+ (Local service or Docker)

### 2. Start PostgreSQL (Optional via Docker)
```bash
docker compose up -d
```

### 3. Backend Setup
```bash
cd backend
cp .env.example .env
npm install

# Run database migrations and seed default templates + initial admin
npx prisma migrate dev --name init
npm run seed

# Run automated tests
npm test

# Start backend development server (default port 5001)
npm run dev
```

### 4. Frontend Setup
```bash
cd ../frontend
cp .env.example .env
npm install

# Start Vite frontend dev server (default port 5173)
npm run dev
```

Visit [http://localhost:5173](http://localhost:5173) to explore the application.

---

## 🔑 Default Seed Credentials

Upon running `npm run seed`:
* **Admin Account**:
  - **Email**: `admin@tailorshop.com`
  - **Password**: `AdminSecurePass@2026!`
* **Customer Account**:
  - **Email**: `customer@tailorshop.com`
  - **Password**: `CustomerPass@2026!`

---

## 🧪 Automated Testing Suite

The backend includes a comprehensive 126-test suite across 8 suites:
```bash
cd backend
npm test
```
* `tests/health.test.ts`: Health and readiness endpoints.
* `tests/auth.test.ts`: Customer registration, single-admin uniqueness, JWT authentication, and rate limiting.
* `tests/catalog.test.ts`: Predefined templates, categories, subcategories, and design CRUD.
* `tests/catalog-import.test.ts`: CSV/Excel template download, dry-run preview, row errors, and atomic commits.
* `tests/orders.test.ts`: Custom measurement creation, order snapshotting, and status transitions.
* `tests/payments.test.ts`: UPI screenshot submissions, approval/rejection, cash payments, and ledger balances.
* `tests/operations.test.ts`: Delivery stages, inventory movements, tailor tasks, QC, and alterations.
* `tests/analytics.test.ts`: Invoices, PDF exports, expenses, and gross profit accounting.

---

## 📦 Production Build & Deployment

To verify and produce production bundles:
```bash
./scripts/build-all.sh
```

### Automated Backup & Restore
* **Create Backup**:
  ```bash
  ./scripts/backup-db.sh
  ```
  Generates a timestamped, gzip-compressed SQL dump and uploads archive in `backups/`.
* **Restore Backup**:
  ```bash
  ./scripts/restore-db.sh backups/tsms_db_YYYYMMDD_HHMMSS.sql.gz backups/tsms_uploads_YYYYMMDD_HHMMSS.tar.gz
  ```

For detailed production deployment instructions (Nginx reverse proxy, PM2 cluster, SSL certificates, cron backups), see [docs/security-audit-and-deployment.md](docs/security-audit-and-deployment.md).
