#Requires -Version 5.1
$ErrorActionPreference = "Continue"
$InstallRoot = "C:\runcalc\v3"
$LogDir = Join-Path $InstallRoot "logs"
if (-not (Test-Path $LogDir)) { New-Item -ItemType Directory -Path $LogDir -Force | Out-Null }

# Ensure the scheduled task is running (it owns the long-lived API/worker)
$task = Get-ScheduledTask -TaskName "ProductionAssistantV3" -ErrorAction SilentlyContinue
if ($task) {
  $info = Get-ScheduledTaskInfo -TaskName "ProductionAssistantV3" -ErrorAction SilentlyContinue
  if ($task.State -ne "Running") {
    Start-ScheduledTask -TaskName "ProductionAssistantV3" -ErrorAction SilentlyContinue
  }
} else {
  # Fallback: start the boot script directly
  $start = Join-Path $InstallRoot "start-v3.ps1"
  if (Test-Path $start) {
    Start-Process -FilePath "powershell.exe" -ArgumentList "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$start`"" -WindowStyle Hidden
  }
}

# Open the app in the browser once the port is up
$open = Join-Path $InstallRoot "open-app.ps1"
if (Test-Path $open) {
  & $open -Port 5000
} else {
  Start-Process "http://localhost:5000"
}
