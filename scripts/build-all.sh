#!/usr/bin/env bash
# ==============================================================================
# Tailor Shop Management System (TSMS) - Full Production Build Pipeline
# ==============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"

echo "================================================="
echo " TSMS Production Build Pipeline"
echo "================================================="

echo "1. Checking Backend..."
cd "${PROJECT_ROOT}/backend"
if [ ! -d "node_modules" ]; then
  echo "-> Installing backend dependencies..."
  npm ci || npm install
fi

echo "-> Generating Prisma client..."
npx prisma generate

echo "-> Compiling TypeScript backend..."
npm run build
echo "✓ Backend build successful (dist/ ready)."

echo ""
echo "2. Checking Frontend..."
cd "${PROJECT_ROOT}/frontend"
if [ ! -d "node_modules" ]; then
  echo "-> Installing frontend dependencies..."
  npm ci || npm install
fi

echo "-> Compiling Vite production assets..."
npm run build
echo "✓ Frontend build successful (dist/ ready)."

echo ""
echo "================================================="
echo " Production builds completed successfully! 🎉"
echo " Backend:  backend/dist"
echo " Frontend: frontend/dist"
echo "================================================="
