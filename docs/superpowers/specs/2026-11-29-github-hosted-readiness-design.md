# Automatic GitHub-hosted readiness

## Owner-approved direction

All required automated V3 checks run in GitHub-hosted Actions. Do not require a
self-hosted runner, external controller, external signing service, or a person
to approve each run. The owner authorized processing the real private workbook
collection in GitHub Actions, rather than replacing it with synthetic fixtures.

This amends the external-controller and per-revision approval requirements in
the earlier full-main-readiness design. It does not waive real workbook tests,
security findings, private-data protection, or exact-revision evidence.
Automated readiness still does not grant operational production approval.

## Verified starting point

- V3's application repository is public.
- Its Actions secret and variable inventories are empty.
- The workspace has 65 private source-library files, approximately 4.7 MB total.
- The existing private tests require a pinned corpus manifest and parser
  expectations. Neither required JSON file was found in the workspace.
- Main's coverage amendment passes. The private lane still requests a disabled
  external controller; the security lane cannot read secret-scanning alerts
  with its ordinary workflow token.

These observations are setup evidence, not a claim that the private corpus has
passed. Do not create expected results from the candidate merely to obtain a pass.

## Selected architecture and alternatives

Use a separate **private** GitHub repository for workbook fixtures and reviewed
expectations, and disposable GitHub-hosted Linux jobs for execution.

The external-controller alternative is rejected by the owner. Public synthetic
fixtures alone remain useful regression coverage but are not an acceptable
replacement for required real-workbook qualification. Encrypted assets in the
public application repository are not needed for this design.

## Private fixture storage

Create `ravenslight2010/Production-assistant-v3-test-data` as a private repository
only after approval of this specification. Never add plaintext private data to
the public application repository, its issues, PR comments, logs, caches, or
artifacts. Abort if the fixture repository is public or its visibility cannot
be verified.

Store the real workbook directory, the separately reviewed manifest, and the
separately reviewed parser expectations in that private repository. Pin an
immutable fixture commit and integrity metadata in the application configuration.
Public configuration must not disclose customer filenames or parsed content.
Private fixtures must not contain application credentials.

Use a read-only credential restricted to the fixture repository for retrieval.
It cannot be the owner's Replit integration credential or a production secret.
The repository Actions secret is `READINESS_CORPUS_TOKEN`. The job may retrieve
fixtures only after locked dependency installation has finished.

Missing credentials, source files, pinned manifest, approved expectations, hash
mismatches, or unexpected corpus skips produce a named non-passing result.

## Hosted execution and privacy

Every main push automatically executes the private tests for that exact source
revision. Manual runs are limited to main and candidates already in main's
history. PR and pull_request_target events cannot retrieve private fixtures.
No required environment reviewer or external callback is involved.

Use a fresh GitHub-hosted Linux job. Before retrieving private files, install
the locked dependencies and the Linux isolation utility. Run candidate tests
in an unprivileged, network-disabled sandbox with:

- read-only application source, dependencies, fixtures, and expectations;
- only disposable writable scratch space;
- no GitHub credentials, host environment, credential files, or metadata access;
- bounded runtime and output;
- captured raw diagnostics that are never streamed to the Actions log.

The host-side wrapper emits only fixed reason codes and bounded aggregate
counts. It must not print private test titles, assertion values, paths, filenames,
or exceptions. Never upload raw logs or screenshots, including on failure.
Cleanup runs on success and failure; cancellation terminates the child sandbox,
and hosted-job disposal is the final cleanup boundary.

Use synthetic canaries to prove redaction, network denial, credential absence,
read-only fixture access, and cleanup. If isolation is unavailable, block rather
than run the same private tests unsandboxed.

## Security authorization

Keep CodeQL, Gitleaks, dependency auditing, and open secret-alert enforcement.
Do not substitute successful scanner execution for clean findings.

Continue using the ordinary workflow token for exact-revision CodeQL lookup.
Use a separate `READINESS_SECRET_SCAN_TOKEN`, restricted to secret-scanning
alert read access on the V3 application repository, solely for that endpoint.
Do not pass that credential to application code or the workbook sandbox.
Missing or rejected authorization must produce an actionable fixed reason code,
not a silent pass.

GitHub does not let this implementation manufacture an owner credential.
The owner must supply the scoped credentials through GitHub's secret interface
or an available secure credential flow. Never request values in ordinary chat.
A GitHub App issuing equivalent short-lived, job-scoped tokens is an acceptable
later alternative, not a prerequisite for a separate service.

## Evidence and policy migration

Version the readiness contract and update the execution lane, evidence verifier,
negative tests, coverage declaration, operator guide, and agent-maintenance
instructions together. Remove the obsolete controller/signature dependency;
do not fabricate independent approval or independently signed receipts.

Private evidence identifies its assurance as automatic GitHub-hosted execution.
Validate source commit/tree/lock, fixture and expectation identities, workflow
run/attempt, command outcomes, and aggregate test counts. Only this run's
allowlisted evidence is accepted by the final report. Wrong-revision, missing,
duplicate, malformed, stale, failed, cancelled, or skipped qualification cannot
pass. Preserve the existing public lane and visual-skip contracts.

Replace obsolete controller/reviewer gaps only with evidence-backed hosted
requirements. Do not delete a gap just to make the aggregate green. Repository
branch protections are distinct from test results and must be reported
accurately, without changing them implicitly.

## Implementation and verification

1. Amend the policy, hosted evidence schema, and negative contract tests.
2. Implement isolated private execution and canary-based privacy tests.
3. Wire automatic main execution and separate security authorization.
4. Provision the private fixture repository and scoped credentials; recover
   the previously reviewed manifest and expectations, or obtain explicit
   approval of independently checked replacements.
5. Update operator and agent guidance and the exact-source impact declaration.
6. Run focused unit/contract tests, private canaries, public regression tests,
   and the real private corpus when its approved inputs are available.
7. Deliver a V3 PR and verify hosted checks. Observe full main qualification
   after the owner's merge; do not merge or publish implicitly.

Completion requires actual passing hosted evidence for the real corpus and
security checks. If approved expected results or credentials remain unavailable,
report the specific setup blocker and leave qualification incomplete.
