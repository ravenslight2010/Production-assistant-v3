@echo off
setlocal EnableExtensions
title Uninstall Production Assistant v3
echo Production Assistant v3 uninstaller
set "ROOT=C:\runcalc\v3"

net session >nul 2>&1
if not %errorlevel%==0 (
  echo.
  echo This uninstall needs Administrator.
  echo A Windows prompt should appear. Click Yes.
  echo.
  echo Set UAC = CreateObject^("Shell.Application"^) > "%TEMP%\v3-elevate.vbs"
  echo UAC.ShellExecute "%~f0", "%*", "", "runas", 1 >> "%TEMP%\v3-elevate.vbs"
  cscript //nologo "%TEMP%\v3-elevate.vbs"
  del "%TEMP%\v3-elevate.vbs" 2>nul
  exit /b
)

echo.
echo This will remove:
echo   - The app at %ROOT%
echo   - The ProductionAssistantV3 scheduled task
echo   - Desktop and Start Menu shortcuts
echo   - The firewall rule for port 5000
echo.
echo Node.js, pnpm, and PostgreSQL will be left installed.
echo.
set /p CONFIRM=Type YES to continue: 
if /I not "%CONFIRM%"=="YES" (
  echo Cancelled.
  pause
  exit /b 0
)

echo.
echo Downloading latest uninstaller script...
set "SCRIPT=%TEMP%\v3-uninstall.ps1"
powershell -NoProfile -Command ^
  "$ErrorActionPreference='Stop';" ^
  "Invoke-WebRequest -Uri 'https://raw.githubusercontent.com/ravenslight2010/Production-assistant-v3/main/scripts/v3/uninstall.ps1' -OutFile '%SCRIPT%' -UseBasicParsing;"
if errorlevel 1 (
  echo Could not download uninstall.ps1. Check internet access.
  pause
  exit /b 1
)

powershell -NoProfile -ExecutionPolicy RemoteSigned -File "%SCRIPT%" -InstallRoot "%ROOT%"
set "EC=%ERRORLEVEL%"
del "%SCRIPT%" 2>nul
echo.
if %EC%==0 (echo Uninstall OK) else (echo Uninstall finished with warnings - see output above)
pause
exit /b %EC%
