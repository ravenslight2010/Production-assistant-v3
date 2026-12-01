#Requires -Version 5.1
param(
  [string]$InstallRoot = "C:\runcalc\v3"
)
$ErrorActionPreference = "Continue"

function Step([string]$Message) { Write-Host ""; Write-Host "==> $Message" -ForegroundColor Cyan }
function Info([string]$Message) { Write-Host "    $Message" }

Step "Stopping scheduled task"
try {
  Stop-ScheduledTask -TaskName "ProductionAssistantV3" -ErrorAction SilentlyContinue
  Unregister-ScheduledTask -TaskName "ProductionAssistantV3" -Confirm:$false -ErrorAction SilentlyContinue
  Info "Removed ProductionAssistantV3 task"
} catch {
  Info "Task remove skipped: $($_.Exception.Message)"
}

Step "Stopping app processes"
Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" -ErrorAction SilentlyContinue |
  Where-Object { $_.CommandLine -like "*$InstallRoot*" -or $_.CommandLine -like "*server\main.mjs*" -or $_.CommandLine -like "*server\worker-main.mjs*" } |
  ForEach-Object {
    Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue
    Info "Stopped node PID $($_.ProcessId)"
  }

Step "Removing shortcuts"
$locations = @(
  (Join-Path ([Environment]::GetFolderPath("Desktop")) "Production Assistant v3.lnk"),
  (Join-Path ([Environment]::GetFolderPath("StartMenu")) "Programs\Production Assistant v3.lnk"),
  (Join-Path ([Environment]::GetFolderPath("CommonDesktopDirectory")) "Production Assistant v3.lnk"),
  (Join-Path ([Environment]::GetFolderPath("CommonStartMenu")) "Programs\Production Assistant v3.lnk")
)
foreach ($link in $locations) {
  if (Test-Path $link) {
    Remove-Item -LiteralPath $link -Force -ErrorAction SilentlyContinue
    Info "Removed $link"
  }
}

Step "Removing firewall rule"
try {
  Remove-NetFirewallRule -DisplayName "Production Assistant v3" -ErrorAction SilentlyContinue
  Info "Removed firewall rule"
} catch {
  Info "Firewall rule remove skipped: $($_.Exception.Message)"
}

Step "Removing install folder"
if (Test-Path $InstallRoot) {
  Remove-Item -LiteralPath $InstallRoot -Recurse -Force -ErrorAction SilentlyContinue
  if (Test-Path $InstallRoot) {
    Info "Could not fully remove $InstallRoot (files may be in use). Reboot and delete manually if needed."
  } else {
    Info "Removed $InstallRoot"
  }
} else {
  Info "$InstallRoot was not present"
}

Step "Done"
Info "Node.js, pnpm, and PostgreSQL were left installed."
Info "To remove PostgreSQL later: winget uninstall --id PostgreSQL.PostgreSQL.17"
