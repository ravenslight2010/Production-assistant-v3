# V3 production-readiness checks

## What the check means

`V3 Production Readiness` verifies exact-revision automated evidence.
PASS is not production approval. FAIL means a verified failure; BLOCKED means
required evidence or infrastructure is missing/invalid. Both are non-success.
All reasons remain visible when failures and blockers coexist.

Every main push requests the full contract. Older main runs are not cancelled
by later pushes. Normal PRs run public coverage without private access. The
full workflow can also be dispatched from main against a commit already in
main's history. Auto-merges explicitly dispatch it for the exact merge commit:
GitHub suppresses push-triggered workflows when a merge is made with
`GITHUB_TOKEN`. Private qualification runs automatically in a GitHub-hosted job.

The owner approved real private workbooks in GitHub-hosted Actions, without an
external controller, self-hosted runner or per-run reviewer. Missing approved
inputs, credentials or sandbox isolation still block qualification. Review open static-security
findings rather than treating successful scanner execution as clean analysis.

The coverage/evidence self-check lane uses Node built-ins only, so it can run
when application dependency installation is blocked. Its success never
substitutes for the separate locked-install, application or security gates.

The owner approved automated-only public checks for ordinary PRs and main on
2026-11-29. No second maintainer is required for public coverage validation on
PRs, main pushes or manual runs from main. Unknown events, non-main manual runs
and missing policy still default to review. Private execution is automatic on
main only, with pinned privately stored inputs. Neither lane grants independent
approval or operational production approval.

## Existing evidence and its limits

- Public unit tests include all discovered script tests, not just the audit
  test previously selected by the package command.
- Browser suites serve the built client; most intercept APIs with synthetic
  fixtures. These are not evidence that real API/SQL wiring works.
- The PostgreSQL harness creates its own local cluster and database, executes
  SQL/role and HTTP integrations, then actual client/API/database journeys.
  Its passed count in a lane envelope is one completed rehearsal, not a count
  of SQL assertions. No production/shared database URL is accepted by this
  readiness runner.
- Chromium visual comparisons stay Chromium-specific; Firefox/WebKit visual
  skips have a named reviewed allowlist. Other unexpected skips block.
- Hosted WebKit mobile viewports are not physical iOS. Chromium phone layouts
  are not physical Android. Hosted Windows reports its actual host version;
  neither legacy workflow establishes real Windows 10/11 qualification.
- The service-worker browser suite installs an older shell, updates to the
  current worker, verifies activation and handoff to the existing page, then
  checks current-shell offline reads and preservation of unrelated browser data.
  The schedule suite drops a committed response, disconnects and reconnects,
  then proves the identical retry does not advance the schedule revision twice.
  These are emulated-browser boundaries; command idempotency also has actual
  PostgreSQL evidence. Neither establishes physical-device qualification.
- The supported-upgrade rehearsal defines schema 0033 as the previous boundary,
  inserts synthetic planning list/item/history/receipt state, applies 0034 twice,
  and verifies state preservation plus an exact replay through the restricted
  API role before later account fixtures resume. Advance that boundary when
  later migrations become the supported upgrade.

## Local checks

Use the pinned Node/pnpm versions from repository configuration. Install with
the frozen lockfile; do not bypass dependency-age policy.

```sh
node --test scripts/readiness-*.test.mjs
node scripts/readiness-coverage.mjs
node scripts/readiness-runner.mjs contract
node scripts/readiness-runner.mjs public
node scripts/readiness-runner.mjs report
```

Lane execution requires a clean committed source tree. Evidence is written
under ignored `.readiness-evidence/`. An incomplete local report is expected to
be BLOCKED, not green. Local calls cannot enter hosted private qualification.

For change-impact validation, supply the exact change-base commit as
`READINESS_BASE`, commit behavior/tests, then print an impact draft:

```sh
node scripts/readiness-coverage.mjs --impact --draft
node scripts/readiness-coverage.mjs --impact
```

Complete the public impact declaration with invariant IDs and exact tests.
`existing-coverage` names the exact assertions when existing tests suffice
(`existing-reviewed` remains a compatible legacy name). Ordinary PRs validate
these explanations, invariant/test references and source digests automatically;
they do not assert another person's approval. Public main runs use the same
automated validation, not a second-maintainer approval gate.
Agents follow [the maintenance skill](../agents/skills/readiness-maintenance.md).
Removed tests/capabilities always need a substantive retirement record;
deleting an entry alone is not enough. Private corpus and expected-result pins
require deliberate review before changing. Never regenerate baselines or private expectations
to hide failures.

## Administrator setup checklist

No separate runner or controller is needed. The owner-approved amendment is
[Automatic GitHub-hosted readiness](superpowers/specs/2026-11-29-github-hosted-readiness-design.md).
It replaces the earlier controller and per-revision reviewer design.

1. Keep the fixture repository named in `privateWorkbooks.repository` private.
   It holds `corpus/`, `manifest.json`, and reviewed
   `parser-expectations.json`. Never upload those files to the public app repo.
2. Pin the fixture commit and SHA-256 identities of the manifest and expectations
   in `readiness/contract.json`. Recover approved expected results; do not
   generate them from the candidate simply to make qualification pass.
3. In the application repository's **Settings → Secrets and variables →
   Actions**, add `READINESS_CORPUS_TOKEN`: a fine-grained credential selecting
   only the private fixture repository, with **Contents: read**. This credential
   is never passed to the application sandbox.
4. Add `READINESS_SECRET_SCAN_TOKEN`: a separate fine-grained credential selecting
   only the application repository, with **Secret scanning alerts: read**.
   Ordinary workflow-token permissions do not supply this authorization.
   A suitably scoped GitHub App token is also valid. Never paste either
   credential into chat, source, PR comments or public logs.
5. The private job installs locked dependencies and bubblewrap before retrieving
   customer data. It performs synthetic isolation canaries, verifies private
   repository visibility and the pinned commit, retrieves only safe regular
   fixture files, checks their approved identities, then runs the six required
   private tests with network and credentials removed.
6. The sandbox exposes only runtime directories, read-only core source and
   dependencies, and read-only fixture inputs. It hides the host home and
   credential files. The wrapper captures bounded private output in memory and
   emits only fixed status codes and aggregate counts. Scratch data is removed
   on failure/cancellation; the GitHub-hosted VM is disposable.
7. `Hosted readiness boundaries` proves isolation with synthetic canaries on
   ordinary PRs without customer data or credentials. Failure is a real failed
   check; do not switch private execution to an unsandboxed fallback.
8. Required branch statuses are a separate administrator control, not fabricated
   readiness evidence. Do not change branch protections implicitly. No
   environment approval or manual per-run reviewer is required by this design.

### Hosted private evidence

`v3-private-hosted/1` records exact repository, source commit/tree/lock,
workflow run/attempt, contract, fixture commit, input digests, status, counts,
and assurance `github-hosted-automatic`. It is an Actions execution result, not
an independently signed or human-approved receipt.

The final report consumes only its own run/attempt's allowlisted artifacts.
PASS requires the isolation, input retrieval and test commands to succeed,
exactly six private tests to pass, zero failures/skips, and matching pinned
identities. Wrong identities, extra fields, stale envelopes, duplicate artifacts,
missing counts and incomplete execution block. Missing setup retains its fixed,
actionable public reason rather than hiding it behind a generic signature error.

## Failure handling and retention

### Account-receipt hashing upgrade

Account command receipts now use bounded Argon2id derivation of the complete
command with a deterministic, domain-separated request salt. This removes the
fast password-derived digest previously persisted alongside the login hash.
Exact new-format retries still produce the same 64-hex receipt fingerprint
across server processes; changed inputs or request identities do not.
Login hashes, sessions and database schemas are unchanged.

Pre-upgrade account command receipts have a different fingerprint. Retrying
one returns the existing request-mismatch conflict without repeating the
mutation; requery canonical state before starting a new command. Do not add a
fast-hash compatibility fallback. Existing receipt retention/purge policy
still applies; this change does not delete or rewrite stored receipts.

Read the commit/run-specific report before retrying. Identify code failures
separately from unavailable infrastructure. No automatic retries or baseline
updates are currently performed; retain the first failure and authorize a new
attempt after addressing its cause. Never disable package safety policies.

Public reports and lane envelopes retain ninety days; sanitized synthetic
browser diagnostics fourteen days, subject to repository retention limits.
Private raw diagnostics never enter those artifacts.

Static analysis consumes the SARIF upload ID from the exact CodeQL invocation,
then verifies its candidate commit before reading results. Valid zero-result
SARIF may omit rule metadata; nonempty results still require resolvable rules.
The evaluator does not select the latest green workflow or scan for a newer main
revision. API permission denials or unavailable analyses remain BLOCKED.

For a private-data incident: disable the private workflow job and revoke its fixture credential,
revoke its execution authorization, restrict access to affected stores, notify
the authorized data owner, preserve access-controlled incident evidence and
verify cleanup before re-enabling. Do not copy the incident payload into a
public issue or ordinary CI artifact.

## Operational approval remains separate

An authorized owner must still assess actual runtime configuration, migration
and data effects, backups and restore evidence, rollback/recovery ownership,
and any physical-device/OS claims. A readiness result never authorizes a
production mutation, deployment or automated repair.
