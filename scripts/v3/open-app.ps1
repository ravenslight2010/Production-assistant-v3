#Requires -Version 5.1
param(
  [ValidateRange(1, 65535)]
  [int]$Port = 5000,
  [ValidateRange(1, 120)]
  [int]$WaitSeconds = 45
)
$ErrorActionPreference = "Continue"
$url = "http://127.0.0.1:$Port/"
$deadline = (Get-Date).AddSeconds($WaitSeconds)
$ready = $false
do {
  try {
    $r = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 2
    if ($r.StatusCode -ge 200 -and $r.StatusCode -lt 500) { $ready = $true; break }
  } catch {}
  Start-Sleep -Milliseconds 400
} while ((Get-Date) -lt $deadline)

$edgePaths = @(
  (Join-Path ${env:ProgramFiles(x86)} "Microsoft\Edge\Application\msedge.exe"),
  (Join-Path $env:ProgramFiles "Microsoft\Edge\Application\msedge.exe"),
  (Join-Path $env:LOCALAPPDATA "Microsoft\Edge\Application\msedge.exe")
)
$edge = $edgePaths | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
if (-not $edge) {
  $cmd = Get-Command msedge.exe -ErrorAction SilentlyContinue
  if ($cmd) { $edge = $cmd.Source }
}
if ($edge) {
  Start-Process -FilePath $edge -ArgumentList @("--app=$url")
} else {
  Start-Process -FilePath $url
}
