#!/usr/bin/env bash
# ==============================================================================
# Tailor Shop Management System (TSMS) - Database & Uploads Restore Script
# ==============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"
BACKUP_DIR="${PROJECT_ROOT}/backups"

# Load backend .env if present
if [ -f "${PROJECT_ROOT}/backend/.env" ]; then
  export $(grep -v '^#' "${PROJECT_ROOT}/backend/.env" | xargs)
fi

DB_NAME="${DB_NAME:-tsms_db}"
DB_USER="${DB_USER:-tsms_user}"
DB_HOST="${DB_HOST:-localhost}"
DB_PORT="${DB_PORT:-5432}"

if [ $# -lt 1 ]; then
  echo "Usage: $0 <path_to_db_backup.sql.gz> [path_to_uploads_backup.tar.gz]"
  echo ""
  echo "Available database backups in ${BACKUP_DIR}:"
  ls -lh "${BACKUP_DIR}"/tsms_db_*.sql.gz 2>/dev/null || echo "  No backups found."
  exit 1
fi

DB_BACKUP="$1"
UPLOADS_BACKUP="${2:-}"

if [ ! -f "${DB_BACKUP}" ]; then
  echo "❌ Error: Database backup file '${DB_BACKUP}' does not exist."
  exit 1
fi

echo "=================================================================="
echo " ⚠️  WARNING: DATABASE RESTORATION"
echo " Target DB: ${DB_NAME} on ${DB_HOST}:${DB_PORT}"
echo " Source:    ${DB_BACKUP}"
echo " THIS WILL OVERWRITE EXISTING DATA IN ${DB_NAME}!"
echo "=================================================================="
read -p "Type 'RESTORE' to proceed: " CONFIRM

if [ "${CONFIRM}" != "RESTORE" ]; then
  echo "Restoration cancelled."
  exit 0
fi

echo "-> Restoring PostgreSQL database..."
if [ -n "${DATABASE_URL:-}" ]; then
  CLEAN_DB_URL="${DATABASE_URL%%\?*}"
  gunzip -c "${DB_BACKUP}" | psql "${CLEAN_DB_URL}"
  echo "✓ PostgreSQL restoration completed using DATABASE_URL."
elif command -v psql >/dev/null 2>&1; then
  PGPASSWORD="${DB_PASSWORD:-tsms_secret_password}" gunzip -c "${DB_BACKUP}" | psql -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" -d "${DB_NAME}"
  echo "✓ PostgreSQL restoration completed."
elif docker ps --format '{{.Names}}' | grep -q "tsms_postgres"; then
  echo "-> Host psql not found. Restoring inside docker container 'tsms_postgres'..."
  gunzip -c "${DB_BACKUP}" | docker exec -i tsms_postgres psql -U "${DB_USER}" -d "${DB_NAME}"
  echo "✓ Docker restoration completed."
else
  echo "❌ Error: Neither psql nor tsms_postgres docker container found."
  exit 1
fi

if [ -n "${UPLOADS_BACKUP}" ]; then
  if [ -f "${UPLOADS_BACKUP}" ]; then
    echo "-> Restoring uploads directory..."
    tar -xzf "${UPLOADS_BACKUP}" -C "${PROJECT_ROOT}/backend"
    echo "✓ Uploads restored to ${PROJECT_ROOT}/backend/uploads"
  else
    echo "⚠️ Warning: Uploads backup '${UPLOADS_BACKUP}' not found. Skipping."
  fi
fi

echo "=================================================================="
echo " Restore completed successfully!"
echo "=================================================================="
