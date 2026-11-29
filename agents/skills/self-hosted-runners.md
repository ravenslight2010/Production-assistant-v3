# Runner evidence and provisioning

Use when a required runner is unavailable, when interpreting Windows/mobile
evidence, or when provisioning the protected workbook qualification boundary.

## Current public lanes

The reusable readiness workflow runs one native hosted `windows-latest` lane
and records the actual host version. The legacy named Windows workflows are
manual hosted checks; they do **not** establish Windows 10 or Windows 11
qualification. Do not add duplicate jobs to imply extra OS coverage.

WebKit runs on a hosted macOS worker; phone/iPad viewports remain emulation.
Chromium phone viewports are not physical Android evidence.

## Private qualification is a separate boundary

Follow [the readiness operator guide](../../docs/readiness.md).
An ordinary persistent self-hosted Actions runner with customer files mounted
is not an approved sandbox. The private controller must independently approve
the candidate and enforce disposable workers, blocked outbound access,
filesystem isolation, private diagnostics and external cleanup/reaping.

No runner/controller was provisioned by the readiness code change. Missing
infrastructure blocks qualification rather than skipping the required lane.
Never expose private data to arbitrary PR checkout code.

## Future physical or specific-OS qualification

Establish the exact OS/browser/device contract, authorized machine owner,
disposable test-data boundary and retained evidence first. Only then provision
a suitable runner under repository-administrator authorization. Existing
[runner setup notes](../../docs/self-hosted-runners.md) are background guidance,
not proof that a machine is online or that its jobs ran.

Do not change runner labels, use emulation as a substitute, or mark an
unavailable required OS/device check as passed. Record the actual unavailable
capability and owner action in the readiness/operational report.
