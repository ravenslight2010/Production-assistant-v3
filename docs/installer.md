# Production Assistant v3 Installer

Windows one-click installer that sets up everything v3 needs to run on a production-floor machine and keeps it running across reboots and user switches.

## Current pin
`Get-V3.cmd` installs immutable source:

- Commit: `04d707bd5af7270d5a6defe696021ddc691fa29b`
- Archive SHA-256: `939b7bfdb94a38dc7b29163dfba9ae23788994833ffab4176b255cfdec7947ce`

## How to run
Double-click `Get-V3.cmd` (or run it from an elevated prompt). It:

1. Requests Administrator
2. Downloads and verifies the pinned source zip
3. Installs Node.js 24.22.3, pnpm, and PostgreSQL (via winget) if missing
4. Creates a local `v3` database/role and writes `C:\runcalc\v3\config\.env`
5. Copies the app to `C:\runcalc\v3\app`, runs `pnpm install` + `pnpm build`
6. Registers a Task Scheduler task `ProductionAssistantV3` that runs at system startup as SYSTEM

Config and the generated Postgres password are kept across updates.

## What starts at boot
The scheduled task runs `C:\runcalc\v3\start-v3.ps1` which:

- Checks the remote pin and re-runs the updater if a newer reviewed commit is published
- Ensures the PostgreSQL service is running
- Starts the API (`node server/main.mjs`) and worker (`node server/worker-main.mjs`)
- Restarts either process if it exits

Because the task is registered as SYSTEM / AtStartup, the app continues running when a user is switched or logged off. Tablets on the LAN stay connected.

## Updating the pin
Do not point the installer at floating `main`.

1. Pick a reviewed commit.
2. Download `https://codeload.github.com/ravenslight2010/Production-assistant-v3/zip/<sha>`.
3. Record the SHA-256.
4. Update `VERSION` and `EXPECTED` in `Get-V3.cmd` together.

## Logs
- Setup: `C:\runcalc\v3\logs\setup-*.log`
- Boot/start: `C:\runcalc\v3\logs\start-*.log`
- API/worker: `C:\runcalc\v3\logs\api.*.log` and `worker.*.log`
