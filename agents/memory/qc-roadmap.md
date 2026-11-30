# QC and reporting roadmap memory

The detailed source of truth is
[QC, incidents, and reporting implementation plan](../../research/qc-reporting-implementation-plan.md).
Read that plan before implementation; this file carries only durable handoff
constraints and known drift.

## Status and execution order

As of 2026-11-30, Slices 1–4 are implemented and Slices 5–7 remain approved but
unimplemented. Handle completion as one continuous objective, executed in order:

1. QC evidence foundation, current-run dashboard, lots, weights, Brix, targets.
2. Component identity/presence, allergen/staging review, cleaning evidence,
   independent cleaning verification, event-high-water-mark run sign-off.
3. Versioned label/date-code references and advisory literal checks.
4. Upcoming-QC planning and committed-import/applied-recipe review.
5. Quality history, corrections/redactions, exports, allergen activity, QC intelligence.
6. Incident reporting, review workflow, deterministic patterns.
7. Operational reports, handoff, finalized evidence, exports, safe audit/receipt visibility.

Each slice still needs its own migration, SQL/API/client tests, browser evidence,
documentation update, commit, and verification. Do not create an unverified
mega-commit or begin owner-gated behavior before its decision.

## Migration-number drift

Slice 1 is `0024-qc-evidence-foundation.sql`; Slice 2 is
`0026-qc-run-verification.sql` because
`0025-active-runs-and-auto-track-debounce.sql` already occupied `0025`. Slice 3
is `0032-qc-advisory-references.sql` because current `main` uses `0027`–`0031`
for runtime grants and operational/import features. Slice 4 is
`0034-qc-upcoming-planning.sql` because `0033-schedule-qa-and-reorder.sql`
occupied the next available number. Later plan migration numbers remain
provisional until freshly inventoried.

Before every migration, inventory current `db/NNNN-*.sql` on freshly fetched
`main` and choose the next actually available number with a matching `.test.sql`.
Update the plan's stale filename when implementing the affected slice. Never
overwrite or renumber another feature's migration to match an older plan.

## Slice 2 verified state — 2026-11-27

The migration, API, generated client, run-verification UI, exact-retry storage,
and authenticated real-PostgreSQL journey are implemented. Public tests, the
Chromium/WebKit/Firefox browser matrix, reviewed Chromium visual comparisons,
SQL replay/races, typecheck/build, and repository guards passed as detailed in
`research/feature-matrix.md`. Sign-off is fenced to the global QC evidence
sequence high-water mark, not a per-run record count; tests must derive that
mark from the canonical dashboard/request rather than hard-code it.

## Slice 3 verified state — 2026-11-29

Migration `0032-qc-advisory-references.sql`, its paired SQL tests, versioned
reference API, literal-check API, generated client, reference manager, advisory
recorder, exact-retry storage, and authenticated real-PostgreSQL journeys are
implemented. Public tests, the Chromium/WebKit/Firefox browser matrix, eight
reviewed Chromium visual comparisons, typecheck/build, and repository guards
passed as detailed in `research/feature-matrix.md`.

On 2026-11-29 the user approved QC-2/QC-3 for manager-authored versioned exact-text
references and literal comparisons using only NFC plus boundary-space trimming.
Case, punctuation, and internal spacing remain meaningful. Historical checks
retain their immutable reference version; missing, withdrawn, stale, ambiguous,
and inapplicable references remain `not-evaluated` with explicit reasons. Exact
retries adopt stored outcomes, and reference conflicts return canonical readback.

No date decoding, shelf-life inference, expected-text inference, or regulatory/
shipping conclusion is authorized or implemented. The next slice is Slice 4.
Manual screen-reader/visual-contrast and physical-device qualification remain
unrun; no independent V6 review, deployment, or production readiness is claimed.

## Slice 4 verified state — 2026-11-30

Migration `0034-qc-upcoming-planning.sql`, paired SQL tests, planning/review API,
generated client, confirmed-state storage, planning editor, and authenticated
real-PostgreSQL journey are implemented. Public tests, the Chromium/Firefox/
WebKit browser matrix, eight reviewed Chromium visual comparisons, the complete
fresh/repeat/upgrade database harness, typecheck/build, dependency audit, and
repository guards passed on the `6250cce1` reconciliation as detailed in
`research/feature-matrix.md`.

Separate label/date-code lists use canonical applied-recipe and aggregate-only
committed-import sources. Stable item identity, revision fencing, exact replay,
all three review states, actor/timestamp/history, and filters are verified.
Planning records retain `run_id = NULL` and do not mutate schedules, imports, or
live runs. Slices 5–7 remain pending. Hosted staging, manual screen-reader and
visual-contrast qualification, physical devices, deployment, and production
readiness remain unrun or unestablished; no AI or regulatory/shipping authority
was added.

## Owner gates

| Gate | What must not be activated without the required decision |
| --- | --- |
| QC-1 | Photo capture/storage, thumbnails, bytes, or photo-history claims. This does not block Slices 1–7. |
| QC-2 | Slice 3 label-reference activation and evaluated pass/fail comparisons. |
| QC-3 | Slice 3 date-code evaluation beyond literal exact-text comparison. |
| QC-4 | Any allergen/QC enforcement, hold, release/shipping decision, cross-contact conclusion, risk score, or near-miss conclusion. Advisory evidence workflows are allowed. |
| QC-5 | Final daily/date-grouped aggregates in Slices 5 and 7. Timestamp-cursor history may precede the decision. |
| QC-6 | External report signing, key IDs/storage/rotation. Immutable snapshots and content hashes remain the default. |
| QC-7 | Hiding or renaming established navigation for unauthorized roles. Keep access guidance while server authorization remains authoritative. |

## Standing product boundary

QC evidence is advisory only. Missing checks and references remain missing or
`not-evaluated`; run-linked checks use immutable run snapshots and effective
substitutions. Reads and writes are facility-scoped through authenticated server
context. Offline is read-only confirmed state with no queued writes.

No AI assessment, diagnosis, confidence, provider, prompt, model, or runtime
dependency is part of this plan. No production deployment or production database
operation is authorized by the roadmap or this memory.
