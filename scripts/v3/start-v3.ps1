#Requires -Version 5.1
# Started by the ProductionAssistantV3 scheduled task at system startup.
$ErrorActionPreference = "Continue"
$InstallRoot = "C:\runcalc\v3"
$LogDir = Join-Path $InstallRoot "logs"
if (-not (Test-Path $LogDir)) { New-Item -ItemType Directory -Path $LogDir -Force | Out-Null }
$LogFile = Join-Path $LogDir ("start-" + (Get-Date -Format "yyyyMMdd-HHmmss") + ".log")

function Log([string]$Message) {
  $line = "[{0}] {1}" -f (Get-Date -Format "HH:mm:ss"), $Message
  Add-Content -LiteralPath $LogFile -Value $line
}

Log "Production Assistant v3 start (user: $env:USERNAME)"

# Load env
$EnvFile = Join-Path $InstallRoot "config\.env"
if (Test-Path $EnvFile) {
  Get-Content $EnvFile | ForEach-Object {
    if ($_ -match '^\s*([^#=]+)=(.*)$') {
      [Environment]::SetEnvironmentVariable($matches[1].Trim(), $matches[2].Trim(), "Process")
    }
  }
  Log "Loaded .env"
} else {
  Log "WARNING: .env not found"
}

# Refresh PATH so node is available under SYSTEM
$machine = [Environment]::GetEnvironmentVariable("Path", "Machine")
$user = [Environment]::GetEnvironmentVariable("Path", "User")
$env:Path = "$machine;$user;$env:ProgramFiles\nodejs"

function Get-NodePath {
  $candidates = @(
    "$env:ProgramFiles\nodejs\node.exe",
    "$env:ProgramFiles (x86)\nodejs\node.exe"
  )
  foreach ($c in $candidates) {
    if (Test-Path $c) { return $c }
  }
  $cmd = Get-Command node -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  return $null
}

$node = Get-NodePath
if (-not $node) {
  Log "FAIL: node.exe not found"
  exit 1
}
Log "Using node: $node"

# Non-blocking update check (do not exit if update is available; just log)
try {
  $remote = "https://raw.githubusercontent.com/ravenslight2010/Production-assistant-v3/main/Get-V3.cmd"
  $tmp = Join-Path $env:TEMP "v3-remote.cmd"
  Invoke-WebRequest $remote -OutFile $tmp -UseBasicParsing -TimeoutSec 8
  $remoteVer = (Select-String -Path $tmp -Pattern 'set "VERSION=([a-f0-9]+)' | Select-Object -First 1).Matches.Groups[1].Value
  $pinFile = Join-Path $InstallRoot "source\pin.txt"
  $localVer = if (Test-Path $pinFile) { (Get-Content $pinFile -Raw).Trim() } else { "" }
  if ($remoteVer -and $remoteVer -ne $localVer) {
    Log "Update available ($remoteVer). Run Get-V3.cmd manually to update. Continuing with current version."
  }
} catch {
  Log "Update check skipped: $($_.Exception.Message)"
}

# Ensure Postgres is up
$svc = Get-Service -Name "postgresql*" -ErrorAction SilentlyContinue | Select-Object -First 1
if ($svc) {
  if ($svc.Status -ne "Running") {
    Start-Service $svc.Name
    Log "Started $($svc.Name)"
    Start-Sleep -Seconds 5
  } else {
    Log "Postgres already running"
  }
} else {
  Log "WARNING: PostgreSQL service not found"
}

# Start API and worker
$app = Join-Path $InstallRoot "app"
if (-not (Test-Path (Join-Path $app "server\main.mjs"))) {
  Log "FAIL: app payload missing at $app"
  exit 1
}
$env:NODE_ENV = "production"
if (-not $env:PORT) { $env:PORT = "5000" }

Log "Starting API and worker from $app"
$api = Start-Process -FilePath $node -ArgumentList "server/main.mjs" -WorkingDirectory $app -PassThru -WindowStyle Hidden -RedirectStandardOutput (Join-Path $LogDir "api.out.log") -RedirectStandardError (Join-Path $LogDir "api.err.log")
$worker = Start-Process -FilePath $node -ArgumentList "server/worker-main.mjs" -WorkingDirectory $app -PassThru -WindowStyle Hidden -RedirectStandardOutput (Join-Path $LogDir "worker.out.log") -RedirectStandardError (Join-Path $LogDir "worker.err.log")
Log "API PID $($api.Id), Worker PID $($worker.Id)"

# Keep alive and restart on exit
while ($true) {
  Start-Sleep -Seconds 15
  if ($api.HasExited) {
    Log "API exited ($($api.ExitCode)); restarting"
    $api = Start-Process -FilePath $node -ArgumentList "server/main.mjs" -WorkingDirectory $app -PassThru -WindowStyle Hidden -RedirectStandardOutput (Join-Path $LogDir "api.out.log") -RedirectStandardError (Join-Path $LogDir "api.err.log")
  }
  if ($worker.HasExited) {
    Log "Worker exited ($($worker.ExitCode)); restarting"
    $worker = Start-Process -FilePath $node -ArgumentList "server/worker-main.mjs" -WorkingDirectory $app -PassThru -WindowStyle Hidden -RedirectStandardOutput (Join-Path $LogDir "worker.out.log") -RedirectStandardError (Join-Path $LogDir "worker.err.log")
  }
}
