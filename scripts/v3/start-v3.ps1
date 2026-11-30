#Requires -Version 5.1
# Started by the ProductionAssistantV3 scheduled task at system startup.
# Checks for a newer pinned source, then starts the API and worker.
$ErrorActionPreference = "Continue"
$InstallRoot = "C:\runcalc\v3"
$LogDir = Join-Path $InstallRoot "logs"
if (-not (Test-Path $LogDir)) { New-Item -ItemType Directory -Path $LogDir -Force | Out-Null }
$LogFile = Join-Path $LogDir ("start-" + (Get-Date -Format "yyyyMMdd-HHmmss") + ".log")

function Log([string]$Message) {
  $line = "[{0}] {1}" -f (Get-Date -Format "HH:mm:ss"), $Message
  Add-Content -LiteralPath $LogFile -Value $line
}

Log "Production Assistant v3 start"

# Load env
$EnvFile = Join-Path $InstallRoot "config\.env"
if (Test-Path $EnvFile) {
  Get-Content $EnvFile | ForEach-Object {
    if ($_ -match '^\s*([^#=]+)=(.*)$') {
      [Environment]::SetEnvironmentVariable($matches[1].Trim(), $matches[2].Trim(), "Process")
    }
  }
}

# Auto-update: compare remote pin
try {
  $remote = "https://raw.githubusercontent.com/ravenslight2010/Production-assistant-v3/main/Get-V3.cmd"
  $tmp = Join-Path $env:TEMP "v3-remote.cmd"
  Invoke-WebRequest $remote -OutFile $tmp -UseBasicParsing -TimeoutSec 10
  $remoteVer = (Select-String -Path $tmp -Pattern 'set "VERSION=([a-f0-9]+)' | Select-Object -First 1).Matches.Groups[1].Value
  $pinFile = Join-Path $InstallRoot "source\pin.txt"
  $localVer = if (Test-Path $pinFile) { (Get-Content $pinFile -Raw).Trim() } else { "" }
  if ($remoteVer -and $remoteVer -ne $localVer) {
    Log "Update available: $remoteVer (local $localVer). Running updater."
    $updater = Join-Path $InstallRoot "Get-V3.cmd"
    if (-not (Test-Path $updater)) { $updater = $tmp }
    Start-Process -FilePath $updater -ArgumentList "/coreonly" -Wait -WindowStyle Hidden
    Log "Updater finished"
    exit 0
  }
} catch {
  Log "Update check failed (continuing): $($_.Exception.Message)"
}

# Ensure Postgres is up
$svc = Get-Service -Name "postgresql*" -ErrorAction SilentlyContinue | Select-Object -First 1
if ($svc -and $svc.Status -ne "Running") {
  Start-Service $svc.Name
  Log "Started $($svc.Name)"
  Start-Sleep -Seconds 5
}

# Start API and worker
$app = Join-Path $InstallRoot "app"
$env:NODE_ENV = "production"
$env:PORT = if ($env:PORT) { $env:PORT } else { "5000" }

Log "Starting API and worker from $app"
$api = Start-Process -FilePath "node" -ArgumentList "server/main.mjs" -WorkingDirectory $app -PassThru -WindowStyle Hidden -RedirectStandardOutput (Join-Path $LogDir "api.out.log") -RedirectStandardError (Join-Path $LogDir "api.err.log")
$worker = Start-Process -FilePath "node" -ArgumentList "server/worker-main.mjs" -WorkingDirectory $app -PassThru -WindowStyle Hidden -RedirectStandardOutput (Join-Path $LogDir "worker.out.log") -RedirectStandardError (Join-Path $LogDir "worker.err.log")

Log "API PID $($api.Id), Worker PID $($worker.Id)"

# Keep the task alive and restart on exit
while ($true) {
  Start-Sleep -Seconds 15
  if ($api.HasExited) {
    Log "API exited; restarting"
    $api = Start-Process -FilePath "node" -ArgumentList "server/main.mjs" -WorkingDirectory $app -PassThru -WindowStyle Hidden -RedirectStandardOutput (Join-Path $LogDir "api.out.log") -RedirectStandardError (Join-Path $LogDir "api.err.log")
  }
  if ($worker.HasExited) {
    Log "Worker exited; restarting"
    $worker = Start-Process -FilePath "node" -ArgumentList "server/worker-main.mjs" -WorkingDirectory $app -PassThru -WindowStyle Hidden -RedirectStandardOutput (Join-Path $LogDir "worker.out.log") -RedirectStandardError (Join-Path $LogDir "worker.err.log")
  }
}
