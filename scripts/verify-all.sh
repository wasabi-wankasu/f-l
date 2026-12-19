#!/usr/bin/env bash
set -euo pipefail

echo "=== [1/4] TypeScript Typecheck ==="
npm run typecheck

echo "=== [2/4] Production Build ==="
npm run build

echo "=== [3/4] Vitest Unit & Simulation Tests ==="
npm run test:unit

echo "=== [4/4] Playwright Offline iPhone E2E & Screenshots ==="
npm run test:e2e

echo "=== ALL VERIFICATION CHECKS PASSED ==="
