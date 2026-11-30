# V1/V2 non-AI feature matrix

Status: approved target scope with implementation waves; not a claim that every row is complete.
Last updated: 2026-11-30.

## Disposition and status vocabulary

Dispositions:

- `port`: carry forward the behavior with the smallest compatible adaptation.
- `combine`: retain complementary V1 and V2 behavior in one V3 workflow.
- `rebuild`: preserve the user outcome but replace the implementation boundary.
- `defer`: retain in approved later scope; not part of the first verified slice.
- `exclude`: deliberately outside the initial non-AI V3 product.

Status labels describe this checkout: `ported` means the underlying V2 behavior was carried into V3; `shell` means the React surface exists; `vertical-slice` means it is in the first end-to-end qualification target; `pending` means no complete V3 user workflow is claimed. Unit tests alone do not establish browser or deployment qualification.

## Identity, access, and application shell

| Feature | V1 behavior | V2 behavior | V3 disposition | Current status |
|---|---|---|---|---|
| Branded entry and authentication | Dark amber landing, sign-in/sign-up, password visibility | Fresh staff sign-in and guarded first-manager bootstrap | `combine`: V1 presentation with V2 Argon2id/opaque-session boundary | `vertical-slice` |
| Account transfer | Existing V1 users and sessions | Fresh V2-only accounts | `rebuild`: fresh V3 accounts; no credential/session transfer | `vertical-slice` |
| Staff directory | Staff management surfaces | Manager-only account list/create, role change, disable | `combine` | `vertical-slice` |
| Roles and permissions | Manager/operator and custom operational roles | Facility-scoped capabilities and role equivalents | `port` with inherited AI capability removed | `ported` |
| Invitations and password recovery | Invitation and forgotten-password routes | Not part of the current staff API | `defer`: design a reviewed V3 account-recovery flow later | `pending` |
| Session revocation | V1 session handling | Revocation on sign-out and affected account changes | `port` | `ported` |
| CSRF and same-origin writes | V1 API protections | Readable CSRF cookie plus required mutation header | `port` | `ported` |
| Facility isolation | Shared application data model | Facility-scoped server queries and commands | `port` | `ported` |
| Navigation | V1 operational sections and manager screens | V2 static operational interface | `combine`: V1-style shell over V3 server state | `shell` |
| PWA/installability | V1 application shell and update handling | V2 service worker/static assets | `rebuild`: V3 manifest and service worker, no API caching | `shell` |
| Offline behavior | Rich local/offline operation and queued intent | Read-only confirmed state; writes wait | `rebuild`: V2 boundary approved | `vertical-slice` |
| Multi-device consistency | V1 synchronization/reconciliation engine | Server revisions, idempotency, receipts, and polling | `rebuild`: server authority, no V1 sync-engine port | `vertical-slice` |

## Live production and stations

| Feature | V1 behavior | V2 behavior | V3 disposition | Current status |
|---|---|---|---|---|
| Run list and detail | Operational home and run views | Facility-scoped canonical runs | `combine` | `vertical-slice` |
| Run creation | V1 planning forms and templates | Server-created planned runs from reviewed products | `rebuild`: V1-style input, V3 request ID and server snapshot | `vertical-slice` |
| Run lifecycle | Start/pause/resume/complete in operational UI | Revision-fenced, idempotent server commands | `combine` | `vertical-slice` |
| Frozen run setup | Recipe/profile snapshots | Product, recipe, setup, and warehouse snapshots | `port` | `ported` |
| Production-rule outcomes | V1 production-rule management/checks | Strict/flexible reviewed rule enforcement | `combine` | `ported` |
| Line station | Live line tracking | Server-owned line inputs/progress | `combine` | `vertical-slice` |
| Dough station | Batch, yield, freezer, and production math | Dough workflow and fractional-yield preservation | `combine` | `vertical-slice` |
| Cheese station | Recipe and batch/stock tracking | Cheese inputs and progress | `combine` | `vertical-slice` |
| Pepperoni station | Supply and applicator tracking | Pepperoni inputs and progress | `combine` | `vertical-slice` |
| Sauce station | Stock, carryover, and production tracking | Sauce inputs and progress | `combine` | `vertical-slice` |
| Frontline station | Frontline cadence and counts | Frontline inputs and progress | `combine` | `vertical-slice` |
| Packaging station | Cases packed and packaging controls | Packaging inputs and progress | `combine` | `vertical-slice` |
| Manual station edits | Rich V1 station controls | Validated station-specific manual commands | `combine`: bind V1 organization to V3 commands | `vertical-slice`; unstarted stations expose the legacy first-update form |
| Automatic progress | Browser/client timers participate in operation | External leased worker owns automatic progress | `port`: no browser-authoritative ticks | `vertical-slice` |
| Worker restart/pause/lease safety | Not the V1 boundary | Supervised worker, health, leases, and pause handling | `port` | `ported` |
| Run templates and run-to-time aids | V1 planning/operator aids | Not present as equivalent V2 workflow | `defer`: rebind only after core math and server state are qualified | `pending` |
| Stoppages, substitutions, and operational notes | V1 operational records | Partial domain candidates rather than complete parity | `defer`: one reviewed V3 audit-connected model | `pending` |

## Schedule and planning

| Feature | V1 behavior | V2 behavior | V3 disposition | Current status |
|---|---|---|---|---|
| Schedule catalog | Day planning and schedule editing | Server catalog and date-scoped schedule state | `combine` | `ported` |
| Schedule commands | Move/edit scheduled work | Revision-fenced schedule commands and exact retry | `rebuild` | `ported` |
| Schedule estimates | V1 run estimates and schedule warnings | Shared baseline estimates with unknown durations explicit | `combine` | `ported` |
| Schedule workbook import | V1 schedule workbook review | Deterministic flat/day-block preview and apply boundary | `port` | `ported` preview, canonical staging/reopen/exact retry, independent per-date Apply, and guarded created-run Undo |
| Recipe/setup warnings | Scheduled recipe checks | Reviewed catalog linkage | `combine` | `pending` |
| Operational Mix Plan | Mix presets, mixes, and planning | Listed as later-phase work, not complete parity | `defer` | `pending` |

## Setup, recipes, and deterministic imports

| Feature | V1 behavior | V2 behavior | V3 disposition | Current status |
|---|---|---|---|---|
| Product/setup master data | Profiles, recipes, production setups | Reviewed setup catalogs and imported products | `combine`: reviewed setup/master data only | `ported` API and React setup CSV/history; full catalog editors `pending` |
| Source-workbook preview | Broad V1 workbook imports | Deterministic parse and read-only preview | `rebuild`: no AI fallback | `ported` API and React review for six source families; complete current-corpus format/fidelity qualification passed locally |
| Mixed queue and combined setup review | V1 multi-file imports and latest-import setup completion | Server-owned staged imports and canonical setup state | `combine`: individual imports remain the only setup writers | `ported` mixed queue, canonical combined projection/history, and coordinated review |
| Whole-corpus qualification | V1 source-library corpus harness | Separately provisioned private workbook tests | `combine`: manifest-driven private evidence plus public synthetic regressions | `ported`; required-private qualification passed locally for all 59 current files against exact manifest/hash, parser, relationship, and deterministic combined-projection expectations; private evidence remains outside Git |
| Review and explicit Apply | Human review in V1 workflows | Staged imports with explicit manager Apply and governed Undo | `combine` | `ported` |
| Import history/retry | V1 import history and reconciliation | Persisted history, request hashes, safe idempotent retry, canonical reopen | `combine` | `ported` |
| CSV templates | V1 import/export templates | Strict synthetic templates, shared CSV parsers, and React template download | `combine` | `ported` |
| Ambiguous rows and aliases | V1 alias learning and broad matching | Exact/reviewed linking; unresolved remains unresolved | `rebuild`: no automatic alias learning | `ported` domain |
| Missing-row deletion | V1 merge/reconciliation behavior | No silent deletion from absent rows | `port` safety rule | `ported` |
| Production rules manager | V1 manager UI | Server enforcement and staged source attribution | `combine` | `ported` API; React `pending` |
| Reviewed die defaults | V1 die/setup defaults | Manager-only reviewed defaults and history | `combine` | `ported` API; React `pending` |
| Named recipes, cheese recipes, dough variants | Rich V1 recipe management | Reviewed catalog foundation, not full UI parity | `defer` complete V1 management parity | `pending` |
| Premixes and mixes | V1 premix/mix creation and reconciliation | Import/capability research and later-phase candidates | `defer` | `ported` deterministic premix source review; full management `pending` |
| Shipping guide | V1 shipping import and packaging data | Deterministic shipping-capacity parser | `combine` | `ported` deterministic source review; full editor `pending` |
| Dough/cheese/sauce guides | V1 guide imports and recipe effects | Deterministic source/capability importers | `combine` | `ported` deterministic source review; full editors `pending` |
| Allergens and substitutions | V1 allergen mapping, warnings, logs | Later-phase candidate | `defer` | `pending` |

## Inventory and warehouse

| Feature | V1 behavior | V2 behavior | V3 disposition | Current status |
|---|---|---|---|---|
| Physical opening count | V1 stock setup | New explicit opening count, including zero quantities | `rebuild`: fresh physical count; no V1 balance transfer | `ported` API and React CSV/staged/Review/Apply/history lifecycle |
| Product stock | Inventory dashboards | Facility/warehouse-scoped stock reads | `combine` | `ported` API and confirmed React readback |
| Multiple warehouses | Multi-location V1 behavior | Multi-warehouse V2 inventory | `combine` | `ported` API and React creation/selection |
| Append-only movements | V1 inventory history | Append-only movement records and bounded history | `port` | `ported` API and React cursor-paginated readback |
| Transfers | Warehouse movement workflows | Manager-scoped transfers | `combine` | `ported` API; React `pending` |
| Adjustments | V1 corrections and stock controls | Inventory movement boundary | `defer` complete adjustment UI and policy review | `pending` |
| Production warehouse | V1 warehouse selection | Manager-scoped run warehouse selection | `port` | `ported` API and React selection |
| Completion consumption | V1 automatic deduction behavior | Transactional exact-once consumption and shortage records | `combine`: V1 math, V3 receipted server write | `vertical-slice` |
| Inventory reconciliation | V1 operational reconciliation | Receipts, movement history, and exact-once protections | `combine` | `vertical-slice` |
| Freezer pull | V1 freezer-pull workflow | Later-phase candidate | `defer` | `pending` |
| Cycle counts | V1 cycle-count workflow | Later-phase candidate | `defer` | `pending` |
| Reorder and use-first aids | V1 warehouse aids | Not equivalent complete V2 workflows | `defer` | `pending` |
| Warehouse needs and switchover | V1 grouped needs and switchover warnings | Warehouse/run linkage foundation | `defer` full V1 presentation parity | `pending` |

## QC, incidents, and reporting

| Feature | V1 behavior | V2 behavior | V3 disposition | Current status |
|---|---|---|---|---|
| QC workflow | Planning, recipe review, labels/date codes, verification | Later-phase candidate | `defer`: rebuild against server-owned V3 data | `vertical-slice`: Slices 1–4 ported lots, weights, Brix, reviewed targets, effective-component checks, allergen/staging review, cleaning/independent verification, high-water-mark sign-off, versioned exact-text label/date-code references, literal advisory checks, separate upcoming label/date-code lists, canonical recipe/aggregate-import sources, and per-item review history; quality history and later reporting remain pending |
| Quality history | V1 history and retention views | Later-phase candidate | `defer` | `pending` |
| Incident reporting and patterns | V1 issue reports and incident panels | Review-incident capability foundation | `defer` | `pending` |
| Operational reports | V1 reports, insights, handoff digest | Run/inventory/server history foundation | `combine` | `pending` |
| CSV export | Current/history run CSV and setup exports | Not complete equivalent V2 UI | `defer`: export confirmed V3 state without exposing secrets | `pending` |
| Audit and receipt visibility | V1 sync/conflict diagnostics | Command receipts, audit/outbox transaction boundary | `combine`: expose safe operational evidence, not internals | `pending` |

## Explicit exclusions and external qualification

| Item | Decision | Status |
|---|---|---|
| AI screens, providers, adapters, prompts, local models, and AI-only role capability | `exclude` from the initial build; research may remain as labeled documentation | Guarded by `check:no-ai` |
| V1 production data, historical runs, sessions, credentials, tokens, and inventory movements | `exclude` from V3 cutover | No access or transfer performed |
| V1 Drizzle schema or mixed V1/V2 migration chains | `exclude`; explicit reviewed V3 SQL only | Current V3 chain inherited from pinned V2 |
| Automatic offline writes | `exclude` initially | Read-only offline boundary |
| Production deployment claim from CI or emulation | `exclude` as evidence | Reserved VM and physical qualification remain separate |
| Self-hosting and local-AI implementation | `defer` research only | No runtime integration |

## First vertical-slice acceptance target

On disposable PostgreSQL, prove: bootstrap/sign-in → reviewed setup/product → opening count → create run → start → manual station update → worker automatic progress → pause/resume → completion → exact-once inventory receipt. Also prove stale-revision conflict, exact retry, reconnect readback, and no offline writes.

Remaining rows stay in approved scope according to their disposition. A `defer` row is phased implementation, not silent removal from the final non-AI target; any later scope reduction or newly discovered V1/V2 contradiction requires owner approval.

## Verification snapshot — 2026-11-21

Verified in an isolated checkout with synthetic data and disposable PostgreSQL 15:

- Production React build, strict TypeScript, server syntax checks, and generated OpenAPI client stability: **PASS**.
- Synthetic unit suite: **173 PASS, 0 FAIL, 2 SKIPPED**. Both skips require private customer workbooks that were not provisioned.
- React Chromium suite: **11 PASS, 0 FAIL**, covering service-worker migration/offline reading, run commands, station conflicts, schedule commands and exact retry, stale conflicts, workbook review/Apply, setup CSV and source-workbook staging/review/exact-retry/Apply/Undo/reopen, source-row confirmation and correction, source-summary preservation, cheese applicator-slot enforcement, inventory warehouse creation, opening-count exact retry/Review/Apply, confirmed stock, movement pagination, production-warehouse selection, manager-only access, offline write lockout, navigation, staff creation, sign-out, and phone/tablet/desktop layouts.
- Disposable PostgreSQL suite: **PASS**, covering migrations, SQL invariants, direct partial schedule updates, concurrent bootstrap/run/station/inventory commands, worker leases and automatic-progress functions, restricted runtime-role access, reviewed imports, inventory, schedules, role revocation, and cutover rehearsal.
- Real Chromium/React/PostgreSQL journey: **PASS**, covering authenticated session use, run preparation, start, first manual station update, stale conflict, pause/resume/complete, exact-once completion receipt, schedule add/update/exact-retry/move/swap/breaks/conflict, deterministic workbook Apply, setup post-commit response loss/exact retry without duplication, canonical setup review, real catalog Apply/Undo readback, deterministic XLSX source preview/reviewed staging/source-summary persistence/real run-template Apply, inventory warehouse creation, opening-count post-commit response loss/exact retry without duplication, explicit Review/Apply, real stock/opening/run-consumption movement assertions, production-warehouse selection, history reopen, staff creation and authentication, reload persistence, offline write lockout, and desktop/phone/tablet emulation.
- WebKit 27.2/Safari-engine React/PostgreSQL run, schedule, setup history/reopen, and inventory readback, including source-workbook summary, applied run-template values, confirmed post-consumption stock, run-consumption movement history, applied opening-count history, and production-warehouse selection, plus tablet-landscape layout checks: **PASS** using the pinned Playwright browser. A deliberately wrong WebKit stock assertion was also confirmed to fail rather than being swallowed. This is engine emulation, not physical iOS Safari evidence.
- Production dependency audit: **PASS**; no known vulnerabilities reported.
- No-AI and research-safety guards: **PASS**.

Qualification limits:

- Private-workbook fidelity: **NOT PROVEN**; the two corpus tests remain explicit skips.
- Supervised API plus external worker as one deployed runtime, physical Android/iOS devices, accessibility audit, Reserved VM pilot, backup/restore rehearsal, and production readiness: **NOT RUN / NOT ESTABLISHED** as applicable.
- This snapshot does not claim complete V1/V2 feature parity. No deployment, production access, or V1 data access occurred.

## Importer completion verification snapshot — 2026-11-25

Setup-3 and the deterministic importer implementation are closed for the current approved corpus:

- Required-private suite: **270 PASS, 0 FAIL, 0 SKIPPED**. Exact external evidence covers the complete 59-file manifest and hashes, 41 canonical source-workbook outcomes, 16 dough/shipping capacity outcomes, both schedule outcomes with fixed dates, six cross-workbook relationships, and the deterministic 41-import combined projection. Private files and detailed goldens remain outside Git.
- Public synthetic suite: **264 PASS, 0 FAIL, 6 SKIPPED**. Every skip is an explicitly private-evidence lane, not a public fidelity claim.
- Chromium suite: **31 PASS, 0 FAIL**, including mixed-file staging, combined review, canonical schedule staging/reopen/exact retry, independent per-date Apply, guarded Undo/reapply, offline lockout, and responsive layouts.
- Disposable PostgreSQL migrations and SQL tests through `0023`, HTTP/PostgreSQL integration, and the authenticated Chromium/PostgreSQL operational journey: **PASS**.
- Production build, strict TypeScript, server/static syntax, generated OpenAPI schema parity, dependency audit, no-AI guard, and research-safety guard: **PASS**.
- WebKit/Safari: **BLOCKED** because the pinned browser executable is not available in this environment. No Safari pass is claimed.
- No deployment, production database operation, production access, or V1 data access occurred. Deferred QC/reporting and other feature-matrix rows remain separate approved work, not silently removed scope.

## QC Slice 1 verification snapshot — 2026-11-25

Verified in an isolated checkout with synthetic accounts/data and disposable PostgreSQL 15:

- Append-only QC evidence, command receipts, audit/outbox parity, separate lots, weight/Brix target snapshots, exact replay, stale-target conflicts, capability authorization, and restricted function-only runtime access: **PASS** through migration `0024`.
- Public synthetic suite: **279 PASS, 0 FAIL, 6 SKIPPED**. All six skips require the private source corpus, which was not provisioned for this run; this is not new private-workbook fidelity evidence.
- React Chromium suite: **33 PASS, 0 FAIL**, including two QC journeys covering record/reload readback, committed-response-loss exact retry, two-session canonical conflicts, immutable target snapshots, role denial without QC reads, keyboard forms, offline lockout, and phone/tablet/desktop layouts.
- Real authenticated Chromium/React/PostgreSQL QC journey: **PASS**, including one persisted lot after post-commit response loss and exact retry, pre-run/30-minute weight outcomes, Brix `not-evaluated`, two-page readback/conflict review, operator denial, offline write lockout, and clean browser/server logs.
- Production build, strict TypeScript, server syntax, generated OpenAPI client byte parity, production dependency audit, no-AI guard, research-safety guard, and diff whitespace check: **PASS**.
- WebKit/Safari: **BLOCKED** because the pinned browser executable is unavailable. No Safari or physical-device pass is claimed. A specialist accessibility audit remains unrun.
- Slice 1 only is implemented. Slices 2–7, photo storage, label/date authority, enforcement/cross-contact behavior, report grouping/signing, and owner-gated navigation changes remain pending. No deployment, production database operation, production access, or V1 data access occurred.

## QC Slice 2 verification snapshot — 2026-11-27

Verified with synthetic accounts/data, pinned Node 24.22.3/pnpm 12.8.1, and disposable PostgreSQL 15.20:

- Migration `0026` and its paired SQL tests: **PASS** on a fresh chain and on idempotent reapplication/repeated tests. Effective-component snapshots/substitutions, explicit unknown states, all allergen-mapping states, independent cleaning verification, immutable sign-off, exact replay, stale high-water-mark conflicts, role/facility denial, audit/outbox parity, restricted function grants, deterministic evidence/sign-off races, and no run/inventory/schedule/shipping authority: **PASS**.
- Public synthetic suite after rebasing onto `0119327`: **319 PASS, 0 FAIL, 6 SKIPPED** out of 325. The six skips require the unprovisioned private source corpus; no new private-workbook fidelity claim is made.
- Browser behavior/accessibility suites: Chromium **49 PASS, 0 FAIL**; WebKit **45 PASS, 0 FAIL, 4 SKIPPED**; Firefox **45 PASS, 0 FAIL, 4 SKIPPED**. The four skips in each non-Chromium engine are only the reviewed Chromium-specific image comparisons. The Slice 2 record/review/sign-off journey passed in all three engines. One initial Firefox Mix Plan `page.goto` timeout passed both its isolated rerun and the repeated complete Firefox suite; no application change was made for that transient navigation failure.
- Reviewed Chromium visual comparisons: **4 PASS, 0 FAIL**. Only the intentional 24-pixel phone-height changes from the longer description and Run verification tab were accepted; desktop baselines were unchanged.
- Real authenticated Chromium/React/PostgreSQL QC journey: **PASS**, including second-manager creation, real component/allergen/cleaning writes, denied self-verification with no persisted verification, independent review, exact actor/time/high-water-mark sign-off, later-evidence `409`, one accepted sign-off only, all five new controls disabled offline, exactly the intended ten run records, and unchanged run status/revision/events.
- Production build, strict TypeScript, server syntax, generated OpenAPI client byte parity, production dependency audit, no-AI guard, research-safety guard, agent-documentation checker, and diff whitespace check: **PASS**.
- Slices 1–2 are implemented; Slices 3–7 and their owner gates remain pending. QC remains advisory evidence only. Manual screen-reader and visual-contrast qualification, physical Android/iOS devices, independent V6 review, deployment, and production readiness: **NOT RUN / NOT ESTABLISHED** as applicable. No production database operation, production access, or V1 data access occurred.

## QC Slice 3 verification snapshot — 2026-11-29

Verified with synthetic accounts/data, pinned Node 24.22.3/pnpm 12.8.1, disposable PostgreSQL 15, and `main` reconciled to `d7a2c953b4d1cab76b964ef2801489f5dd7f7df9`:

- Migration `0032` and its paired SQL tests: **PASS** on a fresh chain and on idempotent reapplication/repeated tests. Versioned publication/revision/withdrawal/reactivation, immutable history, exact replay, request-hash and revision conflicts, NFC plus boundary-space normalization, literal case/punctuation/internal-space comparisons, explicit missing/withdrawn/stale/ambiguous/inapplicable non-evaluation, historical exact-text retention, role/facility denial, restricted function grants, evidence/audit/outbox parity, and run/inventory invariance: **PASS**. Date-code text is compared literally; no date decoding or mapping occurs.
- Focused QC service/HTTP tests: **37 PASS, 0 FAIL**, including canonical reference validation when PostgreSQL JSONB returns object keys in a different order.
- Public synthetic suite: **482 PASS, 0 FAIL, 6 SKIPPED** out of 488. The six skips require the unprovisioned private source corpus; no new private-workbook fidelity claim is made.
- Browser behavior/accessibility suites: Chromium **62 PASS, 0 FAIL, 0 SKIPPED**; WebKit **54 PASS, 0 FAIL, 8 SKIPPED**; Firefox **54 PASS, 0 FAIL, 8 SKIPPED**. Each non-Chromium skip is only a reviewed Chromium-specific image comparison. The Slice 3 literal-check/reference journey passed in all three engines. One pre-rebase Firefox inventory `page.goto` timeout passed in isolation and in a repeated complete suite without an application change. On a rebased tree, one source-workbook reconnect attempt raced a disabled file input; enabled-state waits fixed the test, followed by isolated and complete-suite passes.
- Reviewed Chromium visual comparisons: **8 PASS, 0 FAIL**. Four existing baselines changed intentionally for the longer QC introduction and new tabs; four new reference/advisory desktop/phone baselines were reviewed for clipping, wrapping, overflow, and coherent layouts before acceptance.
- Real API/PostgreSQL Slice 3 journey: **PASS**, including normalized publication, exact replay, request-hash conflicts, concurrent same-body checks, literal pass/fail and all non-evaluation states, stale-reference readback, immutable version history, operator denial, evidence/audit/outbox parity, unchanged run/inventory authority, and one stored record after post-commit response loss plus exact retry.
- Real authenticated Chromium/React/PostgreSQL Slice 3 UI journey: **PASS**, including manager publication/revision/withdrawal/reactivation, automatic and explicit reference selection, literal match/mismatch, response-loss/reload/exact retry without duplicate evidence, two-page canonical stale-conflict review, immutable history, offline lockout of every new mutation, responsive layouts, and clean browser/server error assertions.
- Complete `db/run-local-tests.sh` harness: **PASS** with exit status 0 after sandbox recovery on the final `d7a2c953` reconciliation, including fresh/idempotent migrations, SQL transaction/race tests, real HTTP/PostgreSQL and operational-read integration, authenticated Chromium and WebKit journeys, authenticated QC browser/PostgreSQL coverage, cutover/account lifecycle checks, concurrent QC sign-off/evidence fencing, and the full importer gauntlet. Interrupted and launcher-failed attempts are not counted as passing evidence.
- Production build, strict TypeScript, server syntax, generated OpenAPI declaration byte parity, blocking production dependency audit, no-AI guard, research-safety guard, and agent-documentation checker: **PASS**.
- At that snapshot, Slices 1–3 were implemented and Slice 4 was next. QC remains advisory evidence only, with no date generation/decoding, shelf-life or expected-text inference, AI, regulatory conclusion, Hold/Release, or shipping authority. Manual screen-reader and visual-contrast qualification, physical Android/iOS devices, independent V6 review, deployment, and production readiness: **NOT RUN / NOT ESTABLISHED** as applicable. No production database operation, production access, or V1 data access occurred.

## QC Slice 4 verification snapshot — 2026-11-30

Verified with synthetic accounts/data, pinned Node 24.22.3/pnpm 12.8.1, disposable PostgreSQL 15.20, and `main` reconciled to `6250cce1b554b162e2e9883f24790af6494edf9a`:

- Migration `0034` and its paired SQL tests: **PASS** on a fresh chain, repeated migration, and repeated transaction tests. Multiple independent label/date-code lists, canonical applied-recipe sources, aggregate-only committed-import metadata, stable source identities, add/remove/reorder/notes, revision fencing, exact replay before source/revision re-evaluation, all three review states, actor/timestamp/history, current-state filters with retained inactive-item history, role/facility denial, restricted function-only access, evidence/audit/outbox parity, and append-only review history: **PASS**. Planning evidence retains `run_id = NULL`; schedule, import, and live-run state remain unchanged.
- Public synthetic suite: **614 PASS, 0 FAIL, 6 SKIPPED** out of 620. All six skips require the unprovisioned private source corpus; no new private-workbook fidelity claim is made.
- Browser behavior/accessibility suites: Chromium **69 PASS, 0 FAIL, 0 SKIPPED**; Firefox **61 PASS, 0 FAIL, 8 SKIPPED**; WebKit **61 PASS, 0 FAIL, 8 SKIPPED**. Every non-Chromium skip is only a reviewed Chromium-specific image comparison. The complete planning journey and both new planning accessibility scans passed in all three engines, including separate lists, canonical sources, reorder/notes, review history, exact retry, two-page conflict readback without draft loss, responsive layouts, and offline lockout.
- Reviewed Chromium visual comparisons: **8 PASS, 0 FAIL**. Only the four phone baselines changed, each by the intentional 72-pixel navigation row for Upcoming & review. The 390-pixel captures were reviewed for wrapping, clipping, overflow, and readability; all four desktop baseline hashes remained unchanged.
- Real authenticated Chromium/React/PostgreSQL Slice 4 journey: **PASS**, including applied-recipe and aggregate-import selection, response-loss/reload/identical retry with one persisted revision, confirmed readback, reviewer actor/timestamp/history, a separate date-code list, unchanged schedule/import/live-run rows, null planning run links, and offline write lockout.
- Complete `db/run-local-tests.sh` harness: **PASS** with exit status 0 on the rebased tree, including schema `0033`→`0034` planning/history/receipt preservation, replay before stale-revision handling, restricted-role execution, fresh/idempotent SQL, HTTP/PostgreSQL integration, authenticated Chromium and WebKit operational journeys, authenticated QC Chromium/PostgreSQL coverage, cutover/account lifecycle checks, concurrency/race checks, runtime grants, and the full importer gauntlet.
- Production build, strict TypeScript, server syntax, generated OpenAPI declaration byte parity, blocking production dependency audit with zero findings, no-AI guard, research-safety guard, agent-documentation checker, readiness inventory, and diff whitespace check: **PASS**.
- Slices 1–4 are implemented; Slices 5–7 remain pending. QC remains advisory evidence only, with no date generation/decoding, shelf-life or expected-text inference, AI, regulatory conclusion, Hold/Release, production eligibility, or shipping authority. Hosted staging, manual screen-reader and visual-contrast qualification, physical Android/iOS devices, independent V6 review, deployment, and production readiness: **NOT RUN / NOT ESTABLISHED** as applicable. No production database operation, production access, or V1 data access occurred.
