#!/usr/bin/env pwsh
param(
  [string]$BinPath = 'dist/oradbmon/oradbmon.exe',
  [int]$Port = 18080,
  [string]$HostAddr = '127.0.0.1'
)
$ErrorActionPreference = 'Stop'

if (-not (Test-Path $BinPath)) { throw "Packaged executable not found: $BinPath" }
$baseUrl = "http://$HostAddr:$Port"
$env:ORADBMON_HOST = $HostAddr
$env:ORADBMON_PORT = "$Port"

$proc = Start-Process -FilePath $BinPath -PassThru -WindowStyle Hidden
try {
  $ready = $false
  for ($i = 0; $i -lt 30; $i++) {
    try {
      $r = Invoke-WebRequest -UseBasicParsing "$baseUrl/api/health/live" -TimeoutSec 2
      if ($r.StatusCode -eq 200) { $ready = $true; break }
    } catch {}
    if ($proc.HasExited) { throw "Process exited during startup (code $($proc.ExitCode))" }
    Start-Sleep -Seconds 1
  }
  if (-not $ready) { throw "Health endpoint not reachable at $baseUrl/api/health/live" }
  Write-Host '==> /api/health/live OK'
  (Invoke-WebRequest -UseBasicParsing "$baseUrl/api/health/live").Content
  try {
    Write-Host "`n==> /api/health/ready (best effort)"
    (Invoke-WebRequest -UseBasicParsing "$baseUrl/api/health/ready").Content
  } catch { Write-Host "(ready endpoint not healthy yet)" }
  Write-Host "`n==> Smoke test completed"
}
finally {
  if (-not $proc.HasExited) { Stop-Process -Id $proc.Id -Force }
}
