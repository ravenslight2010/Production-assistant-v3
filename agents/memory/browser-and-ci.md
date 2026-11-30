# Browser and hosted CI memory

Current topology verified against V3 main on 2026-11-30. Re-read the workflows
before relying on this map.

## Repository-native browser tests

- `pnpm test:browser` runs `node --test e2e/*.test.mjs`, not Playwright's
  project runner.
- Harnesses serve production `dist/` on loopback and mock API routes. Build
  first; no live application server or real database is required.
- Chromium is the default. Set both `BROWSER` and `BROWSER_ENGINE` for WebKit
  or Firefox because older harnesses use the latter.
- WebKit/Firefox skip only the eight Chromium visual comparisons in the current
  QC Slice 3 tree. Behavioral, denial, retry, offline, accessibility, and sync
  coverage remains applicable.
- Visual failures may write ignored `test-results/qc-visual/` diagnostics; these
  are not reviewed baselines and must not be committed.
- On the constrained Replit Linux host, the full Firefox suite in default
  parallel mode hit the shell's five-minute limit. The first reported recovery
  test passed alone in 25 seconds, and the serialized full suite completed with
  61 passed, 8 Chromium-only visual skips, and 0 failures. The hosted Firefox
  lane also passed. For local timeouts, isolate or serialize before changing
  assertions; hosted CI is the full acceptance check.

Procedure: [Run browser tests](../skills/run-browser-tests.md).

## Automatic hosted lanes

| Workflow | Blocking evidence |
| --- | --- |
| `Test` | Syntax, generated API parity, typecheck, unit tests, Chromium/WebKit/Firefox browser suites, real-Postgres tests, no-AI and research guards |
| `WebKit mobile viewports` | WebKit mobile viewport emulation on Ubuntu |
| `Android Chrome` | Chromium mobile viewport emulation |
| `PWA checks` | Built manifest and service-worker presence |
| `CodeQL` | Static analysis according to its workflow triggers |

The production dependency audit is a separate blocking `security-audit` job.
The stable required `test` job fails unless unit/API/database checks, all three
browser engines, and that audit all succeed. Direct pushes to `main` are blocked;
open a pull request and wait for its required checks before merge.

The full WebKit behavioral matrix and separate phone/tablet viewport checks use
GitHub-hosted Ubuntu; the latter is WebKit viewport emulation, not physical iOS
Safari evidence. `Repair` runs only for a failed pull-request
`Test` workflow, so a skip after a successful push is expected. The automatic
readiness matrix has a hosted Windows lane; the separate Windows 10/11 workflows
are manual-dispatch jobs on `windows-latest`, not self-hosted runners. None of
the browser workflows is physical-device evidence by itself.

`Browser stability` is scheduled weekly and manually dispatchable. It repeats
`accounts`, `inventory`, and `schedule` three times on Ubuntu WebKit and Windows
Chromium with per-file deadlines. It has no pull-request trigger and uploads only
sanitized JSON outcome logs; screenshots and browser captures are disabled or
excluded. `Staging smoke` is manual-only, gated by the `staging` environment and
an explicit HTTPS root input, and uses no credentials or mutation/deployment
steps. Actual staging is **NOT RUN** as of 2026-11-29 because no isolated staging
target is configured. The client's four checks passed against a disposable
loopback fixture; that is not hosted staging evidence.

## Dated repair evidence

At `2926a4decd86a5dd214d39e179789bf0a89074ca` (`Fix Safari launcher and
workbook queue readiness`), the hosted `Test`, `Safari iOS`, `Android Chrome`,
`PWA checks`, and `CodeQL` runs succeeded. `Repair` skipped as expected.

Local evidence at that same commit:

- Chromium: 46 passed, 0 failed.
- WebKit: 42 passed, 4 Chromium-only visual comparisons skipped, 0 failed.
- Firefox: 42 passed, 4 Chromium-only visual comparisons skipped, 0 failed.
- Public Node tests: 279 passed, 6 skipped, 0 failed.
- Build, typecheck, generated API parity, no-AI/research guards, syntax checks,
  and `git diff --check` passed.

These are historical results for `2926a4d`, not a standing claim about later
commits. No independent V6 review or physical-device qualification was performed.

QC Slice 3 local evidence on the working tree reconciled to
`d7a2c953b4d1cab76b964ef2801489f5dd7f7df9`, 2026-11-29:

- Chromium: 62 passed, 0 failed, 0 skipped.
- WebKit: 54 passed, 0 failed, 8 Chromium-only visual comparisons skipped.
- Firefox: 54 passed, 0 failed, 8 Chromium-only visual comparisons skipped.
  One pre-rebase inventory `page.goto` timeout passed in isolation and in a
  repeated complete suite without an application change. On a rebased tree,
  one source-workbook reconnect attempt raced a disabled file input; enabled-
  state waits fixed the test, followed by isolated and complete-suite passes.
- Public Node tests: 488 total, 482 passed, 0 failed, 6 private-corpus skips.
- Eight reviewed Chromium image comparisons passed. Four existing baselines
  changed only for the intentional longer QC introduction and new tabs; four
  new reference/advisory states were reviewed before acceptance.
- Complete `db/run-local-tests.sh` harness: passed with exit status 0 after
  sandbox recovery on the final `d7a2c953` reconciliation. Earlier interrupted
  or launcher-failed attempts are not counted as evidence.
- Build, typecheck, generated API declaration byte parity, no-AI/research guards,
  agent-documentation checker, and the blocking production dependency audit passed.

The older four-skip entries above remain historical evidence for their named
commits. Browser emulation is not physical Android/iOS evidence; manual
screen-reader and visual-contrast qualification remain unrun.

## Repairs already made — do not regress them

- A main readiness run can be red without a failed browser assertion: the
  required WebKit job was cancelled with `runner_id=0`, no runner name and no
  steps, while the same merged source passed the PR WebKit lane in 373 seconds.
  The readiness report correctly marked WebKit evidence missing and the stable
  test check abandoned. The full behavior matrix now uses Ubuntu-hosted WebKit;
  the separate WebKit mobile viewport workflow also uses Ubuntu.
  **Why:** The macOS job was never assigned a runner before it was cancelled;
  changing the test assertion or treating missing evidence as success would hide
  an infrastructure gap. Repeated checks using the same WebKit harness should
  not depend on separate macOS runner capacity.
  **How to apply:** For a cancelled hosted job, inspect `runner_id`, runner name
  and steps before debugging browser assertions. Keep required evidence
  fail-closed, and route engine coverage to an available hosted runner.

- Six multi-engine harnesses once ran `which chromium` unconditionally on macOS
  even though the resulting path was unused. Safari failed before WebKit could
  launch. The dead lookup was removed; Chromium-only harnesses retained their
  conditional executable lookup.
- Mobile workflows now invoke the self-contained harness with explicit engine
  variables rather than a nonexistent Playwright project or a real server that
  needs an unavailable database.
- The mixed-workbook scenario waits for the source file input to become enabled
  before `setInputFiles()`. This fixes readiness without changing queue,
  rejection, exact-retry, staging, or no-Apply assertions.
- The single-workbook reconnect scenario likewise waits for the file input and
  Preview button to become enabled. A Firefox timeout at that boundary passed
  in isolation before the repair; the repaired file and complete Firefox suite
  both passed. No application behavior or assertion was weakened.
- Inventory reconnect tests wait for canonical requests and enabled controls
  before reload. WebKit page-error filtering was not added.

Detailed failure rules live in [Gotchas](gotchas.md); hosted repair procedure
lives in [Repair hosted CI](../skills/repair-hosted-ci.md).
