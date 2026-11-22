#!/usr/bin/env bash
set -euo pipefail

# Build integrated frontend + backend package for oradbmon (Linux, PyInstaller).
# Usage:
#   bash scripts/build-package.sh
#
# Environment variables:
#   PYTHON_BIN=/path/to/python3     (default: python3)
#   NPM_BIN=npm                     (default: npm)
#   SKIP_FRONTEND_BUILD=1           (skip npm install/build; reuse existing dist)
#   SKIP_PIP_INSTALL=1              (skip pip install steps; assumes env ready)
#   ORADBMON_BUILD_MODE=onedir|onefile (default: onedir; spec currently emits onedir COLLECT)

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

PYTHON_BIN="${PYTHON_BIN:-python3}"
NPM_BIN="${NPM_BIN:-npm}"
BUILD_MODE="${ORADBMON_BUILD_MODE:-onedir}"

if [[ "$BUILD_MODE" != "onedir" && "$BUILD_MODE" != "onefile" ]]; then
  echo "ERROR: ORADBMON_BUILD_MODE must be 'onedir' or 'onefile' (got: $BUILD_MODE)" >&2
  exit 1
fi

if [[ ! -f "backend/pyproject.toml" || ! -f "frontend/package.json" || ! -f "packaging/oradbmon.spec" ]]; then
  echo "ERROR: Run this script from the oradbmon repository with expected project files present." >&2
  exit 1
fi

echo "==> oradbmon package build (mode: $BUILD_MODE)"
echo "    repo: $ROOT_DIR"

if [[ "${SKIP_FRONTEND_BUILD:-0}" != "1" ]]; then
  echo "==> [1/5] Frontend dependencies"
  if [[ -f "frontend/package-lock.json" ]]; then
    (cd frontend && "$NPM_BIN" ci)
  else
    (cd frontend && "$NPM_BIN" install)
  fi

  echo "==> [2/5] Frontend production build"
  (cd frontend && "$NPM_BIN" run build)
else
  echo "==> [1/5] Skipping frontend dependency install (SKIP_FRONTEND_BUILD=1)"
  echo "==> [2/5] Skipping frontend build (SKIP_FRONTEND_BUILD=1)"
fi

if [[ ! -f "frontend/dist/index.html" ]]; then
  echo "ERROR: frontend/dist/index.html not found. Build frontend first or disable SKIP_FRONTEND_BUILD." >&2
  exit 1
fi

echo "==> [3/5] Sync frontend build to backend/app/static (packaging/runtime fallback)"
rm -rf backend/app/static
mkdir -p backend/app/static
cp -a frontend/dist/. backend/app/static/

if [[ "${SKIP_PIP_INSTALL:-0}" != "1" ]]; then
  echo "==> [4/5] Python build dependencies (backend + PyInstaller)"
  "$PYTHON_BIN" -m pip install --upgrade pip
  "$PYTHON_BIN" -m pip install -e "backend[dev]" pyinstaller
else
  echo "==> [4/5] Skipping pip install (SKIP_PIP_INSTALL=1)"
fi

echo "==> [5/5] PyInstaller package"
"$PYTHON_BIN" -m PyInstaller --clean --noconfirm packaging/oradbmon.spec

if [[ "$BUILD_MODE" == "onefile" ]]; then
  echo "NOTE: Spec currently produces onedir output (dist/oradbmon/)."
  echo "      For a true onefile build, adapt packaging/oradbmon.spec to EXE(... a.binaries,a.zipfiles,a.datas, exclude_binaries=False) without COLLECT."
fi

echo "==> Build complete"
echo "    Output: dist/oradbmon/ (onedir)"
echo "    Run (example):"
echo "      cd dist/oradbmon && ./oradbmon"
echo "    Configure runtime via env vars/.env in a writable working directory (see docs/deployment/packaging-and-runtime.md)"
