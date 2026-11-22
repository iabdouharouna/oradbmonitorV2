#!/usr/bin/env pwsh
$ErrorActionPreference = 'Stop'

# Build integrated frontend + backend package for oradbmon (PyInstaller).
# Usage:
#   pwsh scripts/build-package.ps1
# Environment variables:
#   PYTHON_BIN, NPM_BIN, SKIP_FRONTEND_BUILD=1, SKIP_PIP_INSTALL=1

$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

$Python = if ($env:PYTHON_BIN) { $env:PYTHON_BIN } else { 'python' }
$Npm = if ($env:NPM_BIN) { $env:NPM_BIN } elseif ($env:NPM_BIN -eq $null) { 'npm' } else { $env:NPM_BIN }
if (-not $Npm) { $Npm = 'npm' }

if ($env:SKIP_FRONTEND_BUILD -ne '1') {
  Write-Host '==> [1/5] Frontend dependencies'
  Push-Location frontend
  if (Test-Path 'package-lock.json') { & $Npm ci } else { & $Npm install }
  Pop-Location

  Write-Host '==> [2/5] Frontend production build'
  Push-Location frontend
  & $Npm run build
  Pop-Location
} else {
  Write-Host '==> [1/5] Skipping frontend dependency install (SKIP_FRONTEND_BUILD=1)'
  Write-Host '==> [2/5] Skipping frontend build (SKIP_FRONTEND_BUILD=1)'
}

if (-not (Test-Path 'frontend/dist/index.html')) {
  throw 'ERROR: frontend/dist/index.html not found. Build frontend first or disable SKIP_FRONTEND_BUILD.'
}

Write-Host '==> [3/5] Sync frontend build to backend/app/static (packaging/runtime fallback)'
if (Test-Path 'backend/app/static') { Remove-Item -Recurse -Force 'backend/app/static' }
New-Item -ItemType Directory -Force -Path 'backend/app/static' | Out-Null
Copy-Item -Recurse -Force 'frontend/dist/*' 'backend/app/static/'

if ($env:SKIP_PIP_INSTALL -ne '1') {
  Write-Host '==> [4/5] Python build dependencies (backend + PyInstaller)'
  & $Python -m pip install --upgrade pip
  & $Python -m pip install -e 'backend[dev]' pyinstaller
} else {
  Write-Host '==> [4/5] Skipping pip install (SKIP_PIP_INSTALL=1)'
}

Write-Host '==> [5/5] PyInstaller package'
& $Python -m PyInstaller --clean --noconfirm packaging/oradbmon.spec

Write-Host '==> Build complete'
Write-Host '    Output: dist/oradbmon/ (onedir)'
