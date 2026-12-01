@echo off
setlocal EnableExtensions
title Get Production Assistant v3
echo Production Assistant v3 installer/updater
set "VERSION=83cb827955de13daa0e4681648b140874c82e634"
set "EXPECTED=49231a7f742562bde84402dc88f9f9bd3ddbedb543535f2ee4ec5d75a1d8397d"
echo Source pin: %VERSION%
set "ROOT=C:\runcalc\v3"
set "SOURCE=%ROOT%\source\%VERSION%"

net session >nul 2>&1
if not %errorlevel%==0 (
  echo.
  echo This setup needs Administrator.
  echo A Windows prompt should appear. Click Yes.
  echo.
  echo Set UAC = CreateObject^("Shell.Application"^) > "%TEMP%\v3-elevate.vbs"
  echo UAC.ShellExecute "%~f0", "%*", "", "runas", 1 >> "%TEMP%\v3-elevate.vbs"
  cscript //nologo "%TEMP%\v3-elevate.vbs"
  del "%TEMP%\v3-elevate.vbs" 2>nul
  exit /b
)

mkdir "%ROOT%\logs" 2>nul
mkdir "%ROOT%\source" 2>nul

set "MODE=Installing"
if exist "%ROOT%\app\package.json" set "MODE=Updating"
echo %MODE% Production Assistant v3...
echo Config and secrets are kept.

echo Downloading verified source %VERSION%...
powershell -NoProfile -Command ^
  "$ErrorActionPreference='Stop';" ^
  "$archive=Join-Path $env:TEMP 'v3-%VERSION%.zip';" ^
  "Invoke-WebRequest -Uri 'https://codeload.github.com/ravenslight2010/Production-assistant-v3/zip/%VERSION%' -OutFile $archive -UseBasicParsing;" ^
  "$actual=(Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash.ToLowerInvariant();" ^
  "if ($actual -ne '%EXPECTED%') { throw 'Source SHA-256 mismatch' };" ^
  "if (Test-Path -LiteralPath '%SOURCE%') { Remove-Item -LiteralPath '%SOURCE%' -Recurse -Force };" ^
  "$extract=Join-Path $env:TEMP ([Guid]::NewGuid().ToString());" ^
  "Expand-Archive -LiteralPath $archive -DestinationPath $extract;" ^
  "Move-Item -LiteralPath (Join-Path $extract 'Production-assistant-v3-%VERSION%') -Destination '%SOURCE%';"
if errorlevel 1 (
  echo Download or verification failed. Check internet access and try again.
  pause
  exit /b 1
)

powershell -NoProfile -ExecutionPolicy RemoteSigned -File "%SOURCE%\scripts\v3\setup.ps1" -RepoRoot "%SOURCE%" -InstallRoot "%ROOT%"
set "EC=%ERRORLEVEL%"
echo.
if %EC%==0 (echo %MODE% OK - app is starting) else (echo %MODE% FAILED - see %ROOT%\logs)
pause
exit /b %EC%
