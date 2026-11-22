#!/usr/bin/env pwsh
$ErrorActionPreference = 'Stop'

# Deterministic MVP validation gates (no live Oracle integration).
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

$Python = if ($env:PYTHON_BIN) { $env:PYTHON_BIN } else { 'python' }
$env:PYTHONPATH = if ($env:PYTHONPATH) { "$($env:PYTHONPATH);$Root\backend" } else { "$Root\backend" }

Write-Host '==> [1/5] Backend compileall'
& $Python -m compileall backend/app

Write-Host '==> [2/5] Backend tests (pytest, live Oracle env-gated/skipped unless enabled)'
& $Python -m pytest backend/tests -q

Write-Host '==> [3/5] Frontend typecheck'
Push-Location frontend; npm run typecheck; Pop-Location

Write-Host '==> [4/5] Frontend smoke/unit tests'
Push-Location frontend; npm run test; Pop-Location

Write-Host '==> [5/5] Frontend build'
Push-Location frontend; npm run build; Pop-Location

Write-Host '==> MVP validation gates passed'
