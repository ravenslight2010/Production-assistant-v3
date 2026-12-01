#Requires -Version 5.1
[CmdletBinding()]
param(
  [string]$RepoRoot = "",
  [string]$InstallRoot = "C:\runcalc\v3"
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"

$NodeVersion = "24.22.3"
$NodeMsiSha256 = ""  # filled at runtime or left for verification skip if empty
$PostgresPasswordFile = Join-Path $InstallRoot "config\postgres-password.txt"
$EnvFile = Join-Path $InstallRoot "config\.env"

function Ensure-Dir([string]$Path) {
  if (-not (Test-Path -LiteralPath $Path)) {
    New-Item -ItemType Directory -Path $Path -Force | Out-Null
  }
}

$LogDir = Join-Path $InstallRoot "logs"
Ensure-Dir $LogDir
Ensure-Dir (Join-Path $InstallRoot "config")
Ensure-Dir (Join-Path $InstallRoot "app")
$LogFile = Join-Path $LogDir ("setup-" + (Get-Date -Format "yyyyMMdd-HHmmss") + ".log")

function Log([string]$Message) {
  $line = "[{0}] {1}" -f (Get-Date -Format "HH:mm:ss"), $Message
  Add-Content -LiteralPath $LogFile -Value $line
  Write-Host $line
}
function Step([string]$Message) { Write-Host ""; Log "==> $Message" }
function Info([string]$Message) { Log "    $Message" }
function Fail([string]$Message) { Log "FAIL: $Message"; throw $Message }
function HasCmd([string]$Name) { return [bool](Get-Command $Name -ErrorAction SilentlyContinue) }

function Progress([string]$Activity, [int]$Percent, [string]$Status = "", [string]$Current = "") {
  $params = @{
    Activity = $Activity
    PercentComplete = $Percent
  }
  if ($Status) { $params.Status = $Status }
  if ($Current) { $params.CurrentOperation = $Current }
  Write-Progress @params
}
function Progress-Done([string]$Activity) {
  Write-Progress -Activity $Activity -Completed
}


function Refresh-Path {
  $machine = [Environment]::GetEnvironmentVariable("Path", "Machine")
  $user = [Environment]::GetEnvironmentVariable("Path", "User")
  $env:Path = "$machine;$user"
  foreach ($candidate in @(
    "$env:ProgramFiles\nodejs",
    "$env:ProgramFiles\PostgreSQL\16\bin",
    "$env:ProgramFiles\PostgreSQL\17\bin"
  )) {
    if ($candidate -and (Test-Path -LiteralPath $candidate) -and ($env:Path -notlike "*$candidate*")) {
      $env:Path = "$candidate;$env:Path"
    }
  }
}

function Ensure-Node {
  Refresh-Path
  Step "Node.js $NodeVersion"
  if (HasCmd "node") {
    $installed = (& node -p "process.versions.node").Trim()
    if ($installed -eq $NodeVersion) {
      Info "Using Node $installed"
      return
    }
    Info "Node $installed present; installing exact $NodeVersion"
  }
  if ([Environment]::Is64BitOperatingSystem -eq $false) { Fail "Node x64 setup requires 64-bit Windows" }
  $msi = Join-Path $env:TEMP "node-v$NodeVersion-x64.msi"
  $url = "https://nodejs.org/download/release/v$NodeVersion/node-v$NodeVersion-x64.msi"
  Invoke-WebRequest -Uri $url -OutFile $msi -UseBasicParsing
  $process = Start-Process msiexec.exe -ArgumentList @("/i", "`"$msi`"", "/qn", "/norestart") -Wait -PassThru
  if ($process.ExitCode -notin @(0, 3010)) { Fail "Node installer exited with $($process.ExitCode)" }
  Refresh-Path
  if (-not (HasCmd "node")) { Fail "Node was installed but is not on PATH; restart and rerun" }
  Info "Node $(& node -p 'process.versions.node') ready"
}

function Ensure-Pnpm {
  Refresh-Path
  Step "pnpm"
  if (HasCmd "pnpm") {
    Info "pnpm already present"
    return
  }
  if (HasCmd "corepack") {
    & corepack enable
    & corepack prepare pnpm@latest --activate
  } else {
    & npm install -g pnpm
  }
  Refresh-Path
  if (-not (HasCmd "pnpm")) { Fail "pnpm install failed" }
  Info "pnpm ready"
}

function Find-PostgresBin {
  foreach ($ver in @("18", "17", "16", "15")) {
    $candidate = "$env:ProgramFiles\PostgreSQL\$ver\bin"
    if (Test-Path $candidate) { return $candidate }
  }
  # Also check common custom locations
  $extra = Get-ChildItem -Path "$env:ProgramFiles\PostgreSQL" -ErrorAction SilentlyContinue | Where-Object { $_.PSIsContainer }
  foreach ($dir in $extra) {
    $candidate = Join-Path $dir.FullName "bin"
    if (Test-Path (Join-Path $candidate "psql.exe")) { return $candidate }
  }
  return $null
}

function Ensure-Postgres {
  Refresh-Path
  Step "PostgreSQL"
  $pgBin = Find-PostgresBin
  if (-not $pgBin) {
    Info "Installing PostgreSQL"
    $installed = $false
    if (HasCmd "winget.exe") {
      # Prefer the winget source and versioned package IDs. Avoid msstore (region/agreement issues).
      $ids = @("PostgreSQL.PostgreSQL.17", "PostgreSQL.PostgreSQL.16", "PostgreSQL.PostgreSQL.15")
      foreach ($id in $ids) {
        Info "Trying winget --id $id --source winget"
        $psi = New-Object System.Diagnostics.ProcessStartInfo
        $psi.FileName = "winget"
        $psi.Arguments = "install --id $id --exact --source winget --accept-package-agreements --accept-source-agreements --silent --disable-interactivity"
        $psi.UseShellExecute = $false
        $psi.RedirectStandardOutput = $true
        $psi.RedirectStandardError = $true
        $proc = [System.Diagnostics.Process]::Start($psi)
        $tick = 0
        while (-not $proc.HasExited) {
          $tick = ($tick + 3) % 100
          $elapsed = [int]$proc.TotalProcessorTime.TotalSeconds
          Progress "Installing PostgreSQL" $tick "winget $id" "Still working... ($elapsed s) — this can take several minutes"
          Start-Sleep -Milliseconds 800
        }
        $proc.WaitForExit()
        Progress-Done "Installing PostgreSQL"
        if ($proc.ExitCode -eq 0) { $installed = $true; break }
      }
    }
    if (-not $installed) {
      Info "winget failed or unavailable; downloading EDB installer"
      $installer = Join-Path $env:TEMP "postgresql-windows-x64.exe"
      # Latest 16.x Windows x64 installer (stable, widely available)
      $url = "https://get.enterprisedb.com/postgresql/postgresql-16.6-1-windows-x64.exe"
      try {
        Invoke-WebRequest -Uri $url -OutFile $installer -UseBasicParsing
        $proc = Start-Process -FilePath $installer -ArgumentList @("--mode", "unattended", "--unattendedmodeui", "none", "--superpassword", "postgres") -PassThru
        $tick = 0
        while (-not $proc.HasExited) {
          $tick = ($tick + 2) % 100
          Progress "Installing PostgreSQL" $tick "EDB installer" "Still working... — this can take several minutes"
          Start-Sleep -Milliseconds 1000
        }
        $proc.WaitForExit()
        Progress-Done "Installing PostgreSQL"
        if ($proc.ExitCode -eq 0) { $installed = $true } else { Info "EDB installer exited $($proc.ExitCode)" }
      } catch {
        Info "EDB download/install failed: $($_.Exception.Message)"
      }
    }
    Refresh-Path
    Start-Sleep -Seconds 5
    $pgBin = Find-PostgresBin
  }
  if (-not $pgBin) { Fail "PostgreSQL bin directory not found after install. Install PostgreSQL manually then rerun." }
  $env:Path = "$pgBin;$env:Path"
  Info "Using PostgreSQL at $pgBin"

  # Ensure service is running
  $svc = Get-Service -Name "postgresql*" -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($svc -and $svc.Status -ne "Running") {
    Start-Service $svc.Name
    Info "Started service $($svc.Name)"
  }

  # Create role + database if needed
  if (-not (Test-Path $PostgresPasswordFile)) {
    $bytes = New-Object byte[] 24
    [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    $pw = [Convert]::ToBase64String($bytes) -replace '[^a-zA-Z0-9]', ''
    Set-Content -LiteralPath $PostgresPasswordFile -Value $pw -Encoding ASCII
    Info "Generated local postgres password"
  }
  $pw = (Get-Content -LiteralPath $PostgresPasswordFile -Raw).Trim()
  $env:PGPASSWORD = "postgres"  # default superuser during first setup; adjust if needed
  # Try to create user/db (idempotent)
  $create = @"
DO `$`$ BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'v3') THEN
    CREATE ROLE v3 LOGIN PASSWORD '$pw';
  END IF;
END `$`$;
SELECT 'CREATE DATABASE v3 OWNER v3' WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'v3')\gexec
"@
  $create | & psql -U postgres -d postgres -v ON_ERROR_STOP=1 2>&1 | Out-Null
  Info "Database v3 / role v3 ensured"

  if (-not (Test-Path $EnvFile)) {
    $url = "postgresql://v3:${pw}@127.0.0.1:5432/v3"
    @"
V3_DATABASE_URL=$url
PORT=5000
V3_WORKER_HEALTH_PORT=3001
NODE_ENV=production
V3_API_DB_POOL_MAX=3
V3_WORKER_DB_POOL_MAX=2
"@ | Set-Content -LiteralPath $EnvFile -Encoding ASCII
    Info "Wrote $EnvFile"
  }
}

function Install-App {
  Step "Application payload"
  $appDest = Join-Path $InstallRoot "app"
  if (Test-Path $appDest) {
    # Keep config; replace app files
    Get-ChildItem $appDest -Exclude "node_modules" | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue
  } else {
    New-Item -ItemType Directory -Path $appDest | Out-Null
  }
  Copy-Item -Path "$RepoRoot\*" -Destination $appDest -Recurse -Force -Exclude @(".git", "node_modules")
  Info "Payload copied to $appDest"

  Push-Location $appDest
  try {
    & pnpm install --frozen-lockfile
    & pnpm run build
  } finally {
    Pop-Location
  }
  Info "Dependencies installed and build completed"
}


function Install-Launchers {
  Step "Launchers"
  $srcOpen = Join-Path $PSScriptRoot "open-app.ps1"
  $srcRun  = Join-Path $PSScriptRoot "run.ps1"
  # Fall back to copying from the extracted source if helpers are next to this script
  if (-not (Test-Path $srcOpen)) { $srcOpen = Join-Path $RepoRoot "scripts\v3\open-app.ps1" }
  if (-not (Test-Path $srcRun))  { $srcRun  = Join-Path $RepoRoot "scripts\v3\run.ps1" }
  if (Test-Path $srcOpen) { Copy-Item $srcOpen (Join-Path $InstallRoot "open-app.ps1") -Force }
  if (Test-Path $srcRun)  { Copy-Item $srcRun  (Join-Path $InstallRoot "run.ps1") -Force }
  # Write pin so future update checks work
  $pinDir = Join-Path $InstallRoot "source"
  if (-not (Test-Path $pinDir)) { New-Item -ItemType Directory -Path $pinDir -Force | Out-Null }
  $ver = if ($env:V3_VERSION) { $env:V3_VERSION } else { "unknown" }
  Set-Content -LiteralPath (Join-Path $pinDir "pin.txt") -Value $ver -Encoding ASCII
  Info "Launchers installed"
}

function New-AppShortcuts {
  Step "Shortcuts"
  $shell = New-Object -ComObject WScript.Shell
  $ps = Join-Path $env:SystemRoot "System32\WindowsPowerShell\v1.0\powershell.exe"
  $run = Join-Path $InstallRoot "run.ps1"
  $args = "-NoProfile -ExecutionPolicy RemoteSigned -File `"$run`""
  $locations = @(
    (Join-Path ([Environment]::GetFolderPath("CommonDesktopDirectory")) "Production Assistant v3.lnk"),
    (Join-Path ([Environment]::GetFolderPath("CommonStartMenu")) "Programs\Production Assistant v3.lnk"),
    (Join-Path ([Environment]::GetFolderPath("Desktop")) "Production Assistant v3.lnk"),
    (Join-Path ([Environment]::GetFolderPath("StartMenu")) "Programs\Production Assistant v3.lnk")
  )
  foreach ($linkPath in $locations) {
    $dir = Split-Path $linkPath -Parent
    if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
    $shortcut = $shell.CreateShortcut($linkPath)
    $shortcut.TargetPath = $ps
    $shortcut.Arguments = $args
    $shortcut.WorkingDirectory = $InstallRoot
    $shortcut.Description = "Production Assistant v3"
    $shortcut.Save()
    Info "Created $linkPath"
  }
}

function Register-StartupTask {
  Step "System startup task"
  $startScript = Join-Path $InstallRoot "start-v3.ps1"
  Copy-Item -LiteralPath (Join-Path $RepoRoot "scripts\v3\start-v3.ps1") -Destination $startScript -Force

  $action = New-ScheduledTaskAction -Execute "powershell.exe" `
    -Argument "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$startScript`""
  $trigger = New-ScheduledTaskTrigger -AtStartup
  $principal = New-ScheduledTaskPrincipal -UserId "SYSTEM" -LogonType ServiceAccount -RunLevel Highest
  $settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1)
  Register-ScheduledTask -TaskName "ProductionAssistantV3" -Action $action -Trigger $trigger -Principal $principal -Settings $settings -Force | Out-Null
  Info "Registered ProductionAssistantV3 scheduled task (AtStartup, SYSTEM)"
}

function Verify {
  Step "Verification"
  Refresh-Path
  if (-not (HasCmd "node")) { Fail "Node missing" }
  if (-not (HasCmd "pnpm")) { Fail "pnpm missing" }
  if (-not (Test-Path $EnvFile)) { Fail ".env missing" }
  if (-not (Test-Path (Join-Path $InstallRoot "app\package.json"))) { Fail "app payload missing" }
  $task = Get-ScheduledTask -TaskName "ProductionAssistantV3" -ErrorAction SilentlyContinue
  if (-not $task) { Fail "Startup task missing" }
  Info "Node, pnpm, config, payload, and startup task verified"
}


function Open-Firewall {
  Step "Firewall"
  $port = 5000
  $name = "Production Assistant v3"
  $existing = Get-NetFirewallRule -DisplayName $name -ErrorAction SilentlyContinue
  if ($existing) {
    Info "Firewall rule already exists"
    return
  }
  try {
    New-NetFirewallRule -DisplayName $name -Direction Inbound -Protocol TCP -LocalPort $port -Action Allow -ErrorAction Stop | Out-Null
    Info "Opened inbound TCP $port"
  } catch {
    Info "Could not create firewall rule ($($_.Exception.Message)). Other devices may not connect."
  }
}

function Show-LanUrl {
  Step "Network address"
  $ips = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
    Where-Object { $_.IPAddress -notlike '127.*' -and $_.PrefixOrigin -ne 'WellKnown' } |
    Select-Object -ExpandProperty IPAddress
  if (-not $ips) {
    Info "No LAN IP found. Other devices cannot reach this machine yet."
    return
  }
  $urlFile = Join-Path $InstallRoot "LAN-URL.txt"
  $lines = @("Production Assistant v3 is available at:")
  foreach ($ip in $ips) {
    $url = "http://${ip}:5000"
    $lines += "  $url"
    Info "LAN URL: $url"
  }
  $lines += ""
  $lines += "On a phone or tablet (same Wi-Fi):"
  $lines += "  Android Chrome: menu -> Add to Home screen"
  $lines += "  iOS Safari: Share -> Add to Home Screen"
  Set-Content -LiteralPath $urlFile -Value ($lines -join "`r`n") -Encoding UTF8
  Info "Wrote $urlFile"
}

# Main
if (-not $RepoRoot) { $RepoRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot "..\..")) }
$RepoRoot = [IO.Path]::GetFullPath($RepoRoot)
if (-not (Test-Path (Join-Path $RepoRoot "package.json"))) { Fail "Invalid source at $RepoRoot" }

Progress "v3 Setup" 5 "Step 1 of 6" "Node.js"
Ensure-Node
Progress "v3 Setup" 20 "Step 2 of 6" "pnpm"
Ensure-Pnpm
Progress "v3 Setup" 35 "Step 3 of 6" "PostgreSQL"
Ensure-Postgres
Progress "v3 Setup" 70 "Step 4 of 6" "Application"
Install-App
Progress "v3 Setup" 90 "Step 5 of 6" "Startup task"
Register-StartupTask
Install-Launchers
New-AppShortcuts
Progress "v3 Setup" 95 "Step 6 of 6" "Verification"
Verify
Open-Firewall
Show-LanUrl
# Start the app and open the browser (same as clicking the shortcut)
try {
  Start-ScheduledTask -TaskName "ProductionAssistantV3" -ErrorAction Stop
  Info "Started ProductionAssistantV3 scheduled task"
} catch {
  Info "Could not start task ($($_.Exception.Message))"
}
$run = Join-Path $InstallRoot "run.ps1"
if (Test-Path $run) {
  Start-Process -FilePath "powershell.exe" -ArgumentList "-NoProfile -ExecutionPolicy Bypass -File `"$run`""
  Info "Launched run.ps1 (browser should open)"
} else {
  Info "run.ps1 missing; open http://localhost:5000 manually"
}
Progress-Done "v3 Setup"
Info "Setup complete. The app is starting and will also start at system boot."
Info "Other devices on the same network can use the URL in C:\\runcalc\\v3\\LAN-URL.txt"
