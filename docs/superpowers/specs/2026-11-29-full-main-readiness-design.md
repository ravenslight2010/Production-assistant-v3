# V3 full main readiness: execution specification

Status: approved by owner on 2026-11-29; implementation and qualification are
incomplete until the recorded acceptance blockers are resolved.

**Approved amendment:** The later
[GitHub-hosted execution specification](2026-11-29-github-hosted-readiness-design.md)
supersedes this document's external-controller, self-hosted private worker,
per-revision approval and prohibition on private GitHub fixture storage.
The real-corpus, reviewed-expectations, isolation and fail-closed requirements remain.

## Purpose and owner decisions

Every push to main must run the complete automated readiness contract, including
required protected private-workbook qualification. Agents must maintain the
contract and its tests as V3 changes. No missing private evidence, runner,
security result, or required scenario is an implicit pass.

This pipeline qualifies an exact source revision. It does not approve a
production environment or authorize publishing, production writes, or repairs.

### Owner-approved PR policy amendment

On 2026-11-29 the owner chose automated-only ordinary PR checks instead of
requiring another maintainer. Those checks still enforce coverage registration,
source-bound impact explanations, substantive retirement records and all
security/product assertions. They do not claim independent approval.
The owner subsequently extended automated public coverage validation to main
pushes and manual runs from main. Other events/refs and absent policy retain
the review default. Protected private-workbook execution retains independent
approval; missing protected evidence still blocks full readiness.

## Reconciled starting point

Inspected on 2026-11-29:

- Repository: `ravenslight2010/Production-assistant-v3`.
- Main: `5133ca3744b9de600c7ffd404100e1f81761f84a`.
- Accessibility PR 24 has merged. No open PRs were returned by the audit.
- Existing Test workflow covers syntax, generated API, types, public tests,
  guards, PostgreSQL and three browser engines, plus production dependency audit.
- The PostgreSQL harness already runs actual HTTP/PostgreSQL browser journeys,
  QC journeys, restricted-role assertions and a synthetic transfer rehearsal.
  Extend verified missing assertions instead of creating a duplicate harness.
- Separate PWA checks only establish manifest/service-worker file presence;
  behavioral coverage exists elsewhere and needs an explicit coverage map.
- Android/Safari workflows exercise emulated viewports, not physical devices.
- Both named Windows workflows currently use `windows-latest`; they are
  duplicate hosted Windows lanes, not native Windows 10/11 evidence. Agent
  documentation claiming they are manual self-hosted lanes is stale.
- Runner and environment inventories returned zero self-hosted runners and zero
  configured environments.
- The active main ruleset requires a PR and prevents deletion/force updates.
  It requires zero approvals, has no code-owner requirement, and defines no
  required-status-check rule. This is not enough to trust private-data execution.
- Code-scanning alert 1 is open and high severity at the inspected main:
  `js/insufficient-password-hash`, `server/auth-crypto.mjs`.
  [Finding](https://github.com/ravenslight2010/Production-assistant-v3/security/code-scanning/1).
  Treat it as a blocker pending evidence-based remediation or verified scanner
  classification; never suppress it merely to obtain green.
- Secret-scanning API returned no open findings. This snapshot is not evidence
  for a future revision and does not replace a required scan.

## Architecture and boundaries

### 1. Versioned readiness contract

Add a small machine-readable contract and source validator, separate from test
execution and report rendering. It enumerates required lane IDs, allowed
applicability rules, coverage entries, known gaps, reviewed skip rules, security
thresholds and evidence schema version.

Each capability entry records a stable ID, owner role, source patterns, named
invariants, actual test references, lane/evidence type and coverage state.
States are covered, partial, or missing; partial/missing required invariants
block readiness. Do not mark unsupported future product features as failed
implemented functionality. Track retired capabilities with rationale.

Discovery covers existing public test locations and SQL tests. New discovered
suites must be registered; removed or invalid references fail. Sensitive private
case names and file manifests remain outside this public register.

### 2. Public execution lanes

Refactor reusable execution units without weakening the existing stable `test`
check. The full pipeline must consume the following required lanes:

| Lane | Required evidence |
| --- | --- |
| Contract and build | Exact generated API parity, types, syntax, production build, pinned toolchain/frozen install, repository and agent-doc guards |
| Public regression | Public domain/API/logic/import fixtures, counts and approved skips, capability traceability |
| PostgreSQL and connected journeys | Fresh setup, supported upgrade rehearsal, repeat-safe migrations, execute-only API role, authorization, transactions, idempotency/revision conflicts, actual HTTP/client persistence and relevant worker behavior |
| Chromium | Complete existing behavior suite, required desktop/phone/tablet cases, accessibility/keyboard and reviewed visuals |
| Firefox | Complete behavior and applicable accessibility/keyboard cases; intentional Chromium-only visual exclusions recorded |
| WebKit | Complete behavior and applicable accessibility/keyboard cases, including supported mobile viewports |
| PWA lifecycle | Manifest/worker validation, update handoff, supported older shell, offline read-only, reconnect and nonduplicated commands |
| Native hosted Windows | One accurately named hosted Windows build/server/browser lane with recorded actual OS image/version |
| Dependency security | Successful audit and no unresolved high/critical findings under reviewed policy |
| Static and secret security | Successful analysis plus evaluated findings, not just scanner completion |
| Coverage maintenance | Valid register, complete discovery, reviewed change-impact evidence and retirement/skip policy |

Consolidate the duplicate hosted Windows jobs while preserving required check
compatibility until administrators update protections. Do not claim actual
Windows 10/11, physical Android/iOS or screen-reader certification. Such
qualification remains an explicit separate operational requirement when claimed.

Retain existing mobile platform evidence only when it adds a distinct runtime,
viewport or native-host boundary. Moving an existing test into a reusable lane
must preserve assertions, engine selection and diagnostic capture.

The connected smoke must prove sign-in, a real setup/schedule transition,
a run mutation and persisted reload against actual APIs/PostgreSQL. Inventory
the existing connected journeys first and add only absent required boundaries.

### 3. Protected private-workbook lane

No private execution is enabled until an administrator provisions and verifies
the protected boundary. Readiness remains BLOCKED until then.

Use a separately managed, disposable private worker or approved equivalent.
An environment name alone is not a security boundary. Require:

1. Explicit per-revision private-execution approval from an authorized reviewer
   other than the submitting agent; protected-main membership alone is not
   authorization. Protect changes to the executor, policy and expectations.
2. Only a trusted controller may launch the worker. No privileged PR event
   checks out untrusted PR code with private data. A trusted pre-merge run needs
   independent approval of the exact candidate SHA.
3. Public build/install completes before private data is made available.
   No network-capable package installation or lifecycle hooks run after mounting
   the corpus. Do not let the tested app obtain GitHub/cloud credentials.
4. Disable outbound access from the private test process, deny public artifact,
   cache and log channels, and restrict filesystem access to run-scoped scratch,
   read-only corpus and reviewed expectations. Use a private, operator-managed
   execution system that can enforce these controls; do not assume a workflow
   shell wrapper can sandbox malicious app code.
5. Run the actual assessed parser code against an approved corpus version with
   independently reviewed expectations. Do not generate expected output from
   the same candidate during qualification.
6. The trusted controller emits only a strict allowlisted result envelope:
   opaque qualification ID, exact source identity, contract version,
   non-identifying corpus/expectation versions, result and bounded counts.
   Reject arbitrary messages, paths, titles, parser output and extra keys.
7. Retain raw diagnostics only inside the authorized private store with a
   fourteen-day retention policy. Public workflows never fetch raw logs.
8. Destroy the worker/scratch and ephemeral databases after every run, including
   cancellation, with an external expiry/reaper if the worker terminates.

Private evidence must be verifiable as coming from the approved controller and
bound to repository, SHA/tree, run/attempt, contract and approved corpus/
expectation identities. An agent-authored JSON file or ordinary public artifact
cannot attest private qualification. Specify controller authentication and
verification during provisioning; until configured it must fail closed.

This work supplies the adapter, verifier, safe synthetic-canary tests and
operator setup procedure. Actual runner, network policy, approved corpus,
private store, controller identity and reviewer assignment require administrator
authorization; do not provision paid infrastructure or change settings silently.

### 4. Coordinator and evidence verification

Main push runs the full contract without path filters or early-success
shortcuts. All applicable lanes start even if another fails so the report can
show the complete blocker set. Required dependencies still prevent unsafe work.

Prefer reusable workflows under one coordinator/run. If results must be
consumed across runs, verify workflow identity, event, exact revision, contract,
run and attempt; never select the latest green workflow by name.

Record PR head, synthetic merge SHA and actual checked-out SHA separately.
Only the checked-out commit/tree can be qualified. Full manual runs select an
immutable revision; private execution separately requires approval for it.
Ordinary fork PRs retain public checks without private access or privileged
tokens. They are not reported as full private qualification.

Use job-specific timeouts and bounded parallelism with run-specific database
ports and scratch directories. Do not use a main concurrency group that
cancels or replaces earlier commits. Target 45 minutes after provisioning,
measure lane runtimes, and report over-budget runs without reducing coverage.

Each lane envelope records contract/schema version, repository, commit/tree,
event, run/attempt, toolchain, lockfile identity, lane and matrix identity,
commands, result, counts/skips, start/end time, safe artifact references and
any bounded retry provenance. Verify exact key/type/range rules, cardinality,
completion and identity before accepting success.

Unexpected skips, missing matrix members, stale reports, duplicate/ambiguous
results, cancellation, timeouts and unavailable infrastructure are non-passing.
Required security checks inspect applicable findings from the assessed analysis
and revision; API permission failures are BLOCKED, not a clean scan.
Do not bypass dependency release-age policy or retry product failures to hide
them. At most one retry of explicitly transient infrastructure errors may run,
with both attempts retained.

Final machine result: PASS, FAIL, or BLOCKED. PASS requires all required results
to pass. FAIL means at least one verified product/policy failure; BLOCKED means
required evidence is unavailable or invalid without a verified product failure.
Mixed failures retain every reason even if FAIL is the final classification.
All non-PASS outcomes produce a non-success stable GitHub readiness check.

### 5. Coverage maintenance for agents

Add a readiness-maintenance skill and link it from agent orientation,
verification, import, migration and browser guidance.

For every relevant source change, require a structured impact declaration:
changed capability IDs, invariants, mapped changed tests/register entries, or a
reviewed explanation citing exact existing coverage. Bind declarations to the
base/head diff so stale text cannot qualify unrelated changes. A register
timestamp or unrelated test edit is insufficient.

Trigger on API/schema changes, permissions, workbook formats/linking, screens,
run/worker transitions and PWA behavior. Reconcile discovered files and stable
test references. A source area without a matching capability is a coverage gap,
not an ignored path.

Automation validates traceability and policy; it cannot prove assertions are
correct. Ordinary PRs use automated checks and the owner's merge decision.
Public main coverage uses automated validation as approved by the owner.
Protected qualification requires independent review of its trusted workflow,
policy, private expectations, skips and baselines.
Provide explicit administrator
instructions for review/ruleset enforcement; do not pretend CODEOWNERS alone
enforces approval or silently edit repository protections.

### 6. Reports and operational approval

Publish an exact-revision JSON report and GitHub summary: lane results,
coverage gaps, first actionable safe failures, counts/skips, durations,
retry provenance and links to sanitized diagnostics. Public reports retain
ninety days; sanitized failure artifacts fourteen days subject to repository
limits. The private lane cannot upload its raw diagnostic artifacts.

Always say `Automated readiness: PASS / FAIL / BLOCKED`.
Separately say `Production approval: not granted by this pipeline`.
List outstanding actual-environment, backup/restore, recovery ownership and
physical-device qualification without presenting those as automated passes.
No auto-merge setting, green report or artifact authorizes publishing.

## Implementation sequence and review boundaries

1. Owner approves this written execution specification.
2. Implement contract, registry, schemas/verifier and adversarial unit fixtures.
3. Refactor public workflow composition, preserving existing check compatibility;
   add only verified readiness-specific missing scenarios.
4. Add protected-lane adapter/controller verification and synthetic canary tests;
   leave unavailable external controls explicitly blocked.
5. Add change-impact enforcement, agent/operator guidance and report retention.
6. Validate locally at the smallest effective layers; run public CI on the V3
   PR/manual candidate. No production database or private corpus access assumed.
7. Validate protected qualification only after administrator provisioning and
   exact-revision approval. Observe automatic main execution after authorized
   merge; do not equate local task completion with external delivery.

## Acceptance and negative tests

- Reject failed, skipped, cancelled, timed-out, absent, duplicate, wrong-SHA,
  wrong-tree, wrong-lock, wrong-attempt, wrong-contract and incomplete-matrix
  evidence; test malformed JSON/envelopes and invented private attestations.
- Demonstrate a source-only new API/migration/import/UI/worker change fails
  maintenance, while a reviewed exact-coverage explanation can pass.
- Demonstrate deleted/renamed test references and unregistered new suites fail.
- Rehearse fresh/upgrade PostgreSQL setup, restricted API-role access,
  connected persistence and cleanup.
- Demonstrate required missing private data/runner/approval blocks and an
  untrusted PR cannot launch private execution.
- Inject synthetic sensitive canaries into titles/errors/paths/stdout to prove
  only allowlisted private results leave the controller boundary.
- Demonstrate cleanup/reaper behavior on failure and cancellation in the
  approved private environment; never substitute a unit mock for this proof.
- Show real hosted runs with complete lane enumeration, safe report retention,
  preserved earlier-main runs and exact-revision aggregation.
- Keep unavailable administrator actions as incomplete acceptance criteria.
  No readiness PASS or task-complete claim while required evidence is missing.

## Initial blockers and ownership

| Blocker | Owner / next action |
| --- | --- |
| Execution design approval | Owner reviews this document before implementation |
| No protected environment/private controller/runner | Repository administrator provisions approved isolation and controller identity |
| No approved corpus/expectation provisioning verified | Authorized data owner provisions versions privately; do not upload through public CI |
| No independent private execution/policy reviewer configured | Repository owner assigns reviewer and enforcement rules |
| Open high CodeQL finding | Implementer investigates a bounded auth-crypto fix with regression evidence; security reviewer classifies actual finding |
| Existing Windows labels/docs overstate OS evidence | Implementer consolidates and accurately labels hosted coverage; separate real OS qualification stays explicit |
| Current ruleset does not enforce status/owner approvals | Repository administrator reviews required-check and protected-path policy; no silent settings edits |

No runtime code, workflow, security threshold, baseline, private material or
repository setting is changed by this specification.
