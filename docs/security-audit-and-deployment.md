# Tailor Shop Management System (TSMS) - Security Audit & Deployment Guide

## 1. Security Architecture & Audit Report

TSMS is architected for zero-trust boutique operations with defense-in-depth principles across the database, network, application, and storage layers.

---

### 1.1 Single-Admin Architectural Rule & Privilege Escalation Defense
* **Database Invariant**: The PostgreSQL table `users` enforces an immutable partial unique constraint:
  ```prisma
  adminSlot Int? @unique
  ```
  Exactly one administrator row can possess `adminSlot = 1`. Any SQL or ORM attempt to register or elevate a second administrator triggers a PostgreSQL primary/unique constraint violation (`P2002`).
* **Registration Sanitization**: The public registration schema strictly accepts only customer fields:
  ```typescript
  // auth.validator.ts
  export const registerSchema = z.object({
    email: z.string().email(),
    password: z.string().min(6),
    firstName: z.string().min(2),
    lastName: z.string().min(1),
    phone: z.string().min(10).optional(),
  });
  ```
  Any attempt by an attacker to submit `role: 'ADMIN'` in JSON payloads is completely stripped and ignored by Zod.
* **CLI-Only Admin Initialization**: The single administrator is seeded exclusively through authenticated terminal execution via `npm run seed` with credentials declared in server environment variables.

---

### 1.2 Financial Integrity & Decimal Arithmetic
* **Zero Floating-Point Drift**: All currency computations (orders, payments, discounts, expenses, gross profit) use `Prisma.Decimal` and `Decimal.js`.
* **Balance Recalculation Engine**: Outstanding balances are derived via deterministic ledger balance calculation, preventing double-credit exploits or fractional rounding leaks.
* **Immutable Measurement Snapshots**: When an order is placed, customer measurements are copied into `OrderItemMeasurementSnapshot` JSON records. Subsequent modifications to customer measurement profiles never corrupt past or in-progress orders.

---

### 1.3 Transport, Network & Infrastructure Security
* **Helmet**: Enforces secure HTTP response headers (Content-Security-Policy, Strict-Transport-Security, X-Frame-Options, X-Content-Type-Options).
* **CORS Whitelisting**: Restricted to explicitly configured frontend origins (`FRONTEND_URL`), disallowing rogue third-party browser origins from executing authenticated actions.
* **Rate Limiting**:
  - Global API rate limit: 200 requests per 15-minute window per IP.
  - Authentication routes (`/auth/login`, `/auth/register`): Strict 10 requests per 15-minute window to thwart brute-force password cracking.
* **Secure JWT Cookies & Bearer Tokens**:
  - Signed using 256-bit secret (`JWT_SECRET`).
  - Configured with `httpOnly`, `sameSite: 'lax'`, and `secure: true` in production environments.

---

### 1.4 File Upload & Media Sandboxing
* **Multer MIME-Type Validation**:
  - Permitted image types: `image/jpeg`, `image/png`, `image/webp`.
  - Permitted catalog import types: `text/csv`, `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` (XLSX).
  - Executable scripts (`.php`, `.sh`, `.exe`, `.js`) are rejected before disk write.
* **Size Quotas**: Hard-capped at 5MB per upload.

---

## 2. Production Deployment Guide

### 2.1 Server Prerequisites
* **Operating System**: Ubuntu 22.04 LTS / 24.04 LTS or Debian 12
* **Node.js**: v20.x or v22.x LTS (`node -v`)
* **PostgreSQL**: v16 (`psql -V`)
* **Nginx**: High-performance reverse proxy with Certbot (Let's Encrypt SSL)
* **PM2**: Production process manager (`npm install -g pm2`)

---

### 2.2 System Setup & Directory Structure

```bash
# 1. Clone repository to /var/www/tsms
sudo mkdir -p /var/www/tsms
sudo chown -R $USER:$USER /var/www/tsms
git clone <repo-url> /var/www/tsms
cd /var/www/tsms

# 2. Configure Environment Files
cp backend/.env.production.example backend/.env
cp frontend/.env.production.example frontend/.env

# Update backend/.env with production database credentials, strong JWT_SECRET, and admin credentials
nano backend/.env
```

---

### 2.3 Build & Database Setup

```bash
# 1. Run the unified build script
./scripts/build-all.sh

# 2. Run Database Migrations & Single-Admin Seed
cd backend
npx prisma migrate deploy
npm run seed
```

---

### 2.4 PM2 Process Configuration

Create `/var/www/tsms/ecosystem.config.js`:

```javascript
module.exports = {
  apps: [
    {
      name: 'tsms-backend',
      cwd: '/var/www/tsms/backend',
      script: 'dist/server.js',
      instances: 'max',
      exec_mode: 'cluster',
      env: {
        NODE_ENV: 'production',
        PORT: 5000,
      },
      error_file: '/var/log/tsms/backend-error.log',
      out_file: '/var/log/tsms/backend-out.log',
      time: true,
    },
  ],
};
```

Start the application with PM2:
```bash
sudo mkdir -p /var/log/tsms
pm2 start ecosystem.config.js
pm2 save
pm2 startup
```

---

### 2.5 Nginx Reverse Proxy & SSL Configuration

Create `/etc/nginx/sites-available/tsms`:

```nginx
server {
    server_name your-boutique-domain.com;

    # Frontend Static Single Page Application
    root /var/www/tsms/frontend/dist;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    # Backend API Reverse Proxy
    location /api/ {
        proxy_pass http://127.0.0.1:5000/api/;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        client_max_body_size 10M;
    }

    # Uploads Static Assets
    location /uploads/ {
        alias /var/www/tsms/backend/uploads/;
        expires 30d;
        add_header Cache-Control "public, no-transform";
    }

    listen 80;
}
```

Enable site and configure SSL certificate:
```bash
sudo ln -s /etc/nginx/sites-available/tsms /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
sudo certbot --nginx -d your-boutique-domain.com
```

---

### 2.6 Automated Backup Cron Setup

Configure daily automated database and uploads backup:

```bash
crontab -e
```

Add the following entry (runs daily at 2:00 AM):
```cron
0 2 * * * /var/www/tsms/scripts/backup-db.sh >> /var/log/tsms/backup.log 2>&1
```

---

### 2.7 Disaster Recovery Test
To test and verify database restoration from an existing backup:
```bash
./scripts/restore-db.sh /var/www/tsms/backups/tsms_db_YYYYMMDD_HHMMSS.sql.gz /var/www/tsms/backups/tsms_uploads_YYYYMMDD_HHMMSS.tar.gz
```
