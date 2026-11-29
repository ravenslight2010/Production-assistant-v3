# V3 production-readiness checks

## What the check means

`V3 Production Readiness` verifies exact-revision automated evidence.
PASS is not production approval. FAIL means a verified failure; BLOCKED means
required evidence or infrastructure is missing/invalid. Both are non-success.
All reasons remain visible when failures and blockers coexist.

Every main push requests the full contract. Older main runs are not cancelled
by later pushes. Normal PRs run public coverage without private access. The
full workflow can also be dispatched against an exact candidate commit;
private qualification separately requires independent approval of that SHA.

The implementation deliberately starts with private qualification disabled and
explicit administrator review/isolation gaps. It must not go green until the
documented requirements have actual evidence. Review open static-security
findings rather than treating successful scanner execution as clean analysis.

The coverage/evidence self-check lane uses Node built-ins only, so it can run
when application dependency installation is blocked. Its success never
substitutes for the separate locked-install, application or security gates.

The owner approved automated-only public checks for ordinary PRs and main on
2026-11-29. No second maintainer is required for public coverage validation on
PRs, main pushes or manual runs from main. Unknown events, non-main manual runs
and missing policy still default to review. This does not grant independent
approval: protected workbook execution retains its separate approval requirement.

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
- The supported-upgrade rehearsal defines schema 0032 as the previous boundary,
  inserts synthetic schedule/receipt state, applies 0033 twice, and verifies
  state preservation plus an exact replay through the restricted API role.
  Advance that boundary when later migrations become the supported upgrade.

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
be BLOCKED, not green. No local environment flag can assert independent review
or manufacture private qualification.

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
deleting an entry alone is not enough. Protected private qualification still
requires independent approval. Never regenerate baselines or private expectations
to hide failures.

## Administrator setup checklist

No infrastructure, repository settings, credentials or private data are
provisioned automatically.

1. Configure required public statuses. Ordinary PRs and public main runs use automated checks and the
   owner's merge decision, without a second-reviewer requirement. Independently
   authorize protected qualification and its workflow/expectations/baselines.
   The audited main ruleset requires PRs but not green checks or approvals.
   A CODEOWNERS file alone is not enforcement; assign real authorized owners.
2. Provide an independently managed private qualification controller with an
   HTTPS origin and Ed25519 public verification key. Keep its private signing
   key outside the repository and public Actions workers.
3. Establish controller authentication using GitHub OIDC with audience
   `v3-private-qualification`. Validate issuer, audience, repository identity,
   immutable workflow identity, exact candidate SHA, event/ref, run/attempt and
   token lifetime. Do not accept arbitrary repository-issued files as approval.
4. Require an independent approver for each exact revision. A main merge does
   not authorize private data exposure, and PR-triggered privileged checkout
   is prohibited. Administrative review must authorize the workflow/controller
   identity as well as the candidate.
5. Provision disposable isolated private workers. Finish public installs/builds
   before mounting approved read-only corpus and independently reviewed golden
   expectations. Deny outbound network, GitHub/cloud credentials, host files,
   public logs/artifacts/caches and persistent writable storage to tested code.
6. Provision the private corpus, manifest and expectations outside Git and
   public CI. Use existing private-corpus tests with required mode inside the
   isolated worker. Preserve the existing versions/provenance; do not generate
   goldens from the candidate being qualified.
7. Demonstrate synthetic-canary redaction, exact-version verification,
   cancellation cleanup, destructive-test isolation and external expiry/reaping.
   Retain raw diagnostics only in an access-controlled private store for
   fourteen days; never route them through public job stdout/stderr.
8. Review the public controller configuration in the readiness contract and
   enable it only after the isolation rehearsal is accepted. Remove a required
   gap only with witnessed evidence and independent review.

### Controller interface

The public client makes `POST /qualify` with a short-lived GitHub OIDC bearer
token and an allowlisted identity request. It waits at most 25 minutes.
The controller owns provisioning, execution, independent approval and cleanup;
the public client is intentionally not a sandbox or a private worker.

Response is exactly `{payload, signature}`. Sign the UTF-8 `JSON.stringify`
representation of `payload` with Ed25519 and encode the signature in base64.
Payload keys:

- `schema`: `v3-private-receipt/1`.
- Exact `repository`, `commit`, `tree`, `lock`, `run`, `attempt`, `contract`.
- `status`: PASS, FAIL or BLOCKED.
- `qualification`, `corpusVersion`, `expectationsVersion`: approved opaque
  alphanumeric/hyphen identifiers, 8–80 characters; no filenames or names.
- `approved`: true only after independent exact-revision approval.
- `expires`: epoch milliseconds, no more than one hour in the future.
- `passed`, `failed`, `skipped`: bounded nonnegative integer counts.

PASS requires positive passed count and zero failures/skips. Extra keys,
unsigned data, wrong identities, expired receipts and unknown signing keys
block. HTTP errors and response parsing failures produce generic public reason
codes without exposing response bodies or private error messages.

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

For a private-data incident: stop private qualification at the controller,
revoke its execution authorization, restrict access to affected stores, notify
the authorized data owner, preserve access-controlled incident evidence and
verify cleanup before re-enabling. Do not copy the incident payload into a
public issue or ordinary CI artifact.

## Operational approval remains separate

An authorized owner must still assess actual runtime configuration, migration
and data effects, backups and restore evidence, rollback/recovery ownership,
and any physical-device/OS claims. A readiness result never authorizes a
production mutation, deployment or automated repair.
