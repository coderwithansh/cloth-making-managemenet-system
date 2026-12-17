#!/usr/bin/env bash
# ==============================================================================
# Tailor Shop Management System (TSMS) - Automated Database & Uploads Backup
# ==============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"
BACKUP_DIR="${PROJECT_ROOT}/backups"
TIMESTAMP="$(date +"%Y%m%d_%H%M%S")"

# Load backend .env if present
if [ -f "${PROJECT_ROOT}/backend/.env" ]; then
  # Export vars without comments
  export $(grep -v '^#' "${PROJECT_ROOT}/backend/.env" | xargs)
fi

DB_NAME="${DB_NAME:-tsms_db}"
DB_USER="${DB_USER:-tsms_user}"
DB_HOST="${DB_HOST:-localhost}"
DB_PORT="${DB_PORT:-5432}"

mkdir -p "${BACKUP_DIR}"

echo "=========================================="
echo " Starting TSMS Backup: ${TIMESTAMP}"
echo "=========================================="

DB_BACKUP_FILE="${BACKUP_DIR}/tsms_db_${TIMESTAMP}.sql.gz"
echo "-> Backing up PostgreSQL database (${DB_NAME})..."

if [ -n "${DATABASE_URL:-}" ]; then
  CLEAN_DB_URL="${DATABASE_URL%%\?*}"
  echo "-> Backing up PostgreSQL database using DATABASE_URL..."
  pg_dump "${CLEAN_DB_URL}" --clean --if-exists | gzip > "${DB_BACKUP_FILE}"
  echo "✓ Database backup created: ${DB_BACKUP_FILE} ($(du -h "${DB_BACKUP_FILE}" | cut -f1))"
elif command -v pg_dump >/dev/null 2>&1; then
  PGPASSWORD="${DB_PASSWORD:-tsms_secret_password}" pg_dump -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" -d "${DB_NAME}" --clean --if-exists | gzip > "${DB_BACKUP_FILE}"
  echo "✓ Database backup created: ${DB_BACKUP_FILE} ($(du -h "${DB_BACKUP_FILE}" | cut -f1))"
elif docker ps --format '{{.Names}}' | grep -q "tsms_postgres"; then
  echo "-> Host pg_dump not found. Using docker container 'tsms_postgres'..."
  docker exec -t tsms_postgres pg_dump -U "${DB_USER}" -d "${DB_NAME}" --clean --if-exists | gzip > "${DB_BACKUP_FILE}"
  echo "✓ Docker database backup created: ${DB_BACKUP_FILE} ($(du -h "${DB_BACKUP_FILE}" | cut -f1))"
else
  echo "⚠️ Warning: Neither pg_dump nor tsms_postgres container found. Skipping SQL dump."
fi

UPLOADS_BACKUP_FILE="${BACKUP_DIR}/tsms_uploads_${TIMESTAMP}.tar.gz"
UPLOADS_DIR="${PROJECT_ROOT}/backend/uploads"

if [ -d "${UPLOADS_DIR}" ] && [ "$(ls -A "${UPLOADS_DIR}" 2>/dev/null)" ]; then
  echo "-> Backing up uploaded media assets..."
  tar -czf "${UPLOADS_BACKUP_FILE}" -C "${PROJECT_ROOT}/backend" uploads
  echo "✓ Media backup created: ${UPLOADS_BACKUP_FILE} ($(du -h "${UPLOADS_BACKUP_FILE}" | cut -f1))"
else
  echo "-> No uploads found in ${UPLOADS_DIR}. Skipping media backup."
fi

# Retention policy: keep last 14 days of backups
echo "-> Enforcing 14-day retention policy..."
find "${BACKUP_DIR}" -type f -name "tsms_*.gz" -mtime +14 -exec rm -f {} +
echo "✓ Retention policy applied."

echo "=========================================="
echo " TSMS Backup Completed Successfully"
echo " Backup directory: ${BACKUP_DIR}"
echo "=========================================="
