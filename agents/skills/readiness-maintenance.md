---
name: readiness-maintenance
description: Maintain V3 readiness coverage when changing APIs, migrations, imports, UI, workers, permissions, PWA behavior or GitHub checks.
---

# Maintain V3 readiness

Read [the readiness operator guide](../../docs/readiness.md) before editing
readiness policy or its execution lanes.

## Change behavior and coverage together

1. Fetch main and inspect the actual change base. Read
   [the coverage register](../../readiness/coverage.json), not remembered counts.
2. Identify the affected capability and invariants. Add focused assertions at
   their source-of-truth layer. Keep mock browser evidence separate from actual
   HTTP/PostgreSQL journeys and private-workbook qualification.
3. Register any new/renamed suites and map new source areas. Do not remove tests
   or change baseline/expectation files to make a red check green.
4. Commit the behavior and tests, then use the exact base commit to print an
   impact draft with `node scripts/readiness-coverage.mjs --impact --draft`.
   Supply `READINESS_BASE` using the existing approved environment mechanism.
5. Complete `readiness/impacts/current.json`: capability IDs, invariant IDs,
   actual changed relevant tests and a concrete explanation. The digest binds
   the declaration to the changed source; changing source again requires a new
   digest. The draft is not an approved expectation or a substitute for tests.
6. If existing coverage is sufficient, use `existing-coverage` and name the
   exact assertions. Ordinary PRs and public main runs use the owner's approved automated-only
   policy: validate references/digests and explanations, not another person's
   approval. `existing-reviewed` remains a compatible legacy name.
7. Public main automation is limited to pushes/manual runs from main; unknown
   events or refs and absent policy retain the review default. The owner approved
   automatic GitHub-hosted private execution on main: no separate controller,
   self-hosted runner or per-run reviewer. Its private fixture commit and
   reviewed expectations remain pinned. Do not auto-regenerate baselines or
   private expectations to hide failures, or mistake automation for independent approval.

## Verify and report

Run the relevant unit/integration suites, then inventory and impact validation.
Use the registered CI lane for the affected boundary. Public checks force
private-corpus skips; only the isolated automatic main job qualifies private data.

Report the actual assessed commit, run/attempt, tested layers and remaining
coverage gaps. Missing runners, failed scanners and unprovisioned private
qualification are BLOCKED, never a pass or certification of production.

## Protect private materials

Private workbooks, manifests and expectations belong only in the approved private
fixture repository. Never copy them, parsed rows, identifying paths, raw failure
messages or credentials into the public app repository, agent documentation,
logs or artifacts. Public reports receive only allowlisted aggregate evidence.

See [the hosted execution amendment](../../docs/superpowers/specs/2026-11-29-github-hosted-readiness-design.md)
for the trust boundary and administrator prerequisites.
