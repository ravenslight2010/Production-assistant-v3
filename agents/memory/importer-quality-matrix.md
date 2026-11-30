# V1/V2/V3 importer quality matrix

This is a source-pinned comparison of importer behavior, not a feature-count
score. It is subordinate to the approved V3 import design and does not
authorize restoring V1 AI matching, learned aliases, or implicit writes.

## Compared source snapshots

| Version | Repository | Commit |
| --- | --- | --- |
| V1 | [Production-run-calculator](https://github.com/ravenslight2010/Production-run-calculator) | [`8769908bc25f5ed05943d1a2e50f34dee108b91a`](https://github.com/ravenslight2010/Production-run-calculator/commit/8769908bc25f5ed05943d1a2e50f34dee108b91a) |
| V2 | [Replit-v2-main](https://github.com/ravenslight2010/Replit-v2-main) | [`b28f1264fa27b28013aca1f8339836908650bd8e`](https://github.com/ravenslight2010/Replit-v2-main/commit/b28f1264fa27b28013aca1f8339836908650bd8e) |
| V3 baseline | [Production-assistant-v3](https://github.com/ravenslight2010/Production-assistant-v3) | [`11d9f118b9e6b2a758b0618687c4e03ca01fa724`](https://github.com/ravenslight2010/Production-assistant-v3/commit/11d9f118b9e6b2a758b0618687c4e03ca01fa724) |

The V3 column describes the reviewed starting snapshot for this change. New
tests on this branch are listed separately; they do not become main-branch
qualification until merged and checked there.

## How to judge “better”

Compare the versions on source-layout coverage, exact values and native units,
identity accuracy, source provenance, safe staging and Apply, idempotent
retries, persistence/history, operator clarity, and reproducible tests. A
version can be stronger on one dimension and weaker on another. V3's approved
no-AI, deterministic design is a product boundary, not a reason to copy V1's
broadest matching behavior.

Status means:

- **Present** — a comparable implementation and test evidence are linked.
- **Partial** — a useful path exists, but parity or a required assertion is
  missing.
- **Missing** — no implementation was found in the pinned source.
- **Not verified** — the inspected evidence cannot establish the behavior.

## Source-family and workflow comparison

| Import area | V1 | V2 | V3 baseline | Strongest evidence and practical conclusion |
| --- | --- | --- | --- | --- |
| Product/spec workbooks | **Present** — [parser](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/parseSpecSheet.ts), [tests](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/specImport.test.ts); broader layouts and AI-backed matching. | **Present** — [parser](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/source-workbook-import.mjs), [tests](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/source-workbook-import.test.mjs). | **Present** — [parser](https://github.com/ravenslight2010/Production-assistant-v3/blob/11d9f118b9e6b2a758b0618687c4e03ca01fa724/core/source-workbook-import.mjs), [tests](https://github.com/ravenslight2010/Production-assistant-v3/blob/11d9f118b9e6b2a758b0618687c4e03ca01fa724/core/source-workbook-import.test.mjs). | V1 is broader historically; V3 is the better fit for the approved deterministic target because it preserves citations and requires staging and Apply. Do not treat AI or learned matching as a V3 parity requirement. |
| Dough and sauce guides | **Present** — [recipe guide parser](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/recipeGuideImport.ts), [commit tests](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/recipeGuideImport.commit.test.ts). | **Present** — [source importer](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/source-workbook-import.mjs), [tests](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/source-workbook-import.test.mjs). | **Present** — [source importer](https://github.com/ravenslight2010/Production-assistant-v3/blob/11d9f118b9e6b2a758b0618687c4e03ca01fa724/core/source-workbook-import.mjs), [tests](https://github.com/ravenslight2010/Production-assistant-v3/blob/11d9f118b9e6b2a758b0618687c4e03ca01fa724/core/source-workbook-import.test.mjs). | V3 leads on explicit provenance and fail-closed handling. Preserve V1's unit, family, and product distinctions, not its auto-learning. |
| Cheese mix specifications | **Present** — [cheese parser](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/cheeseImport.ts), [dialog](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/CheeseImportDialog.tsx), [merge/re-import tests](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/__tests__/CheeseImportDialog.mergeReimport.test.tsx). | **Present** — [source importer](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/source-workbook-import.mjs), [tests](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/source-workbook-import.test.mjs). | **Present** for explicit recipe-slot import — [source importer](https://github.com/ravenslight2010/Production-assistant-v3/blob/11d9f118b9e6b2a758b0618687c4e03ca01fa724/core/source-workbook-import.mjs), [review test](https://github.com/ravenslight2010/Production-assistant-v3/blob/11d9f118b9e6b2a758b0618687c4e03ca01fa724/e2e/setup-catalog.browser.test.mjs). **Partial** for the richer dedicated recipe-management and merge/re-import evidence found in V1. | V1 has deeper editor and re-import evidence; V3 has the safer staged import boundary. V3 still needs a deliberate recipe-management parity decision. |
| Premix and mix sources | **Present** — [premix parser](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/premixImport.ts), [merge/re-import tests](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/__tests__/PremixImportDialog.mergeReimport.test.tsx). | **Present** — [source importer](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/source-workbook-import.mjs), [tests](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/source-workbook-import.test.mjs). | **Present** — [source importer](https://github.com/ravenslight2010/Production-assistant-v3/blob/11d9f118b9e6b2a758b0618687c4e03ca01fa724/core/source-workbook-import.mjs), [unit tests](https://github.com/ravenslight2010/Production-assistant-v3/blob/11d9f118b9e6b2a758b0618687c4e03ca01fa724/core/source-workbook-import.test.mjs), [review tests](https://github.com/ravenslight2010/Production-assistant-v3/blob/11d9f118b9e6b2a758b0618687c4e03ca01fa724/core/combined-setup-review.test.mjs). | V3 has the strongest explicit staged review. Keep per-pizza ounces distinct from per-batch pounds; do not invent conversions. |
| Shipping and capacity workbooks | **Partial** — [recipe guide](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/recipeGuideImport.ts), [shipping importer](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/shippingImport.ts). | **Present** — [capacity parser](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/workbook-capacity-import.mjs), [tests](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/workbook-capacity-import.test.mjs). | **Present** — [capacity parser](https://github.com/ravenslight2010/Production-assistant-v3/blob/11d9f118b9e6b2a758b0618687c4e03ca01fa724/core/workbook-capacity-import.mjs), [tests](https://github.com/ravenslight2010/Production-assistant-v3/blob/11d9f118b9e6b2a758b0618687c4e03ca01fa724/core/workbook-capacity-import.test.mjs). | V3 leads on explicit formula protection and source citations while retaining typed units. |
| Setup/catalog CSV | **Not verified** — no comparable strict code-keyed staging path was found in the pinned evidence. | **Present** — [CSV parsers](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/import-csv.mjs), [tests](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/import-csv.test.mjs). | **Present** — [CSV parsers](https://github.com/ravenslight2010/Production-assistant-v3/blob/11d9f118b9e6b2a758b0618687c4e03ca01fa724/core/import-csv.mjs), [tests](https://github.com/ravenslight2010/Production-assistant-v3/blob/11d9f118b9e6b2a758b0618687c4e03ca01fa724/core/import-csv.test.mjs), [browser review](https://github.com/ravenslight2010/Production-assistant-v3/blob/11d9f118b9e6b2a758b0618687c4e03ca01fa724/e2e/setup-catalog.browser.test.mjs). | V3 has the clearest browser-visible history, explicit Apply, and guarded Undo evidence. |
| Mixed files and combined setup review | **Present** — [queue logic](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/mixedImportQueue.ts), [review queue](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/MixedImportReviewQueue.tsx). | **Partial** — source-family imports exist, but a comparable canonical combined review was not verified in the pinned evidence; see [V2 source matrix](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/research/v1-import-source-matrix.md). | **Present** — [combined projection](https://github.com/ravenslight2010/Production-assistant-v3/blob/11d9f118b9e6b2a758b0618687c4e03ca01fa724/core/combined-setup-review.mjs), [tests](https://github.com/ravenslight2010/Production-assistant-v3/blob/11d9f118b9e6b2a758b0618687c4e03ca01fa724/core/combined-setup-review.test.mjs), [browser flow](https://github.com/ravenslight2010/Production-assistant-v3/blob/11d9f118b9e6b2a758b0618687c4e03ca01fa724/e2e/setup-catalog.browser.test.mjs). | V3 is strongest: it coordinates pinned imports, shows dependencies and conflicts, and remains separate from the individual Apply writer. |
| Schedule workbooks | **Present** — [schedule review](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/importScheduleReview.ts), [scheduled-day tests](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/scheduledDays.test.ts). | **Present** — [parser](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/schedule-workbook-import.mjs), [tests](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/schedule-workbook-import.test.mjs). | **Present** — [parser](https://github.com/ravenslight2010/Production-assistant-v3/blob/11d9f118b9e6b2a758b0618687c4e03ca01fa724/core/schedule-workbook-import.mjs), [history SQL tests](https://github.com/ravenslight2010/Production-assistant-v3/blob/11d9f118b9e6b2a758b0618687c4e03ca01fa724/db/0023-schedule-import-history.test.sql), [baseline browser review](https://github.com/ravenslight2010/Production-assistant-v3/blob/11d9f118b9e6b2a758b0618687c4e03ca01fa724/e2e/schedule.browser.test.mjs). Mapping assertion was **Partial** in the baseline. | V3 has the strongest per-date history, retry, and guarded Undo boundary. The new branch-local browser case in `e2e/schedule.browser.test.mjs` checks that ambiguous and unmatched product/template links remain blank and cannot stage until explicitly selected. |
| Reopen, retries, Apply, and Undo | **Present** — [history](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/importHistory.ts), [tests](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a/artifacts/run-calculator/src/importHistory.test.ts). | **Present** — [CSV import lifecycle](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/import-csv.mjs), [database tests](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/db/0007-approved-setup-catalogs.test.sql). | **Present** — [setup lifecycle](https://github.com/ravenslight2010/Production-assistant-v3/blob/11d9f118b9e6b2a758b0618687c4e03ca01fa724/db/0022-combined-setup-review.sql), [schedule lifecycle](https://github.com/ravenslight2010/Production-assistant-v3/blob/11d9f118b9e6b2a758b0618687c4e03ca01fa724/db/0023-schedule-import-history.sql). | V3 has the clearest source/parser-version pins, canonical reopen, independent schedule-date receipts, and explicit separation from live runs. |

## Current format boundary

- **XLSX:** spec, dough, sauce, premix, cheese/mix, shipping/capacity, and
  schedule workbook paths, each with family-specific parsing and review.
- **DOCX:** supported for sauce-guide text only; do not generalize this to
  other import families without tests and owner approval.
- **CSV:** strict catalog/setup templates and separately validated import
  records.
- **Not established:** PDF, image/OCR, arbitrary spreadsheets, macros,
  external-link retrieval, and recurring automatic workbook ingestion. Do not
  add these as “parity” work without evidence that they solve an approved need.

## End-to-end flow

Use [V1 profile to V3 runs](v1-profile-to-v3-runs.md) for the full sequence:
reviewed source files produce setup catalogs; managers resolve explicit links
and apply; schedule files independently produce dated planned runs; creating a
live run snapshots the selected product, setup, recipes, warehouse, and target.
The V3 [run-creation SQL test](https://github.com/ravenslight2010/Production-assistant-v3/blob/11d9f118b9e6b2a758b0618687c4e03ca01fa724/db/0006-run-inventory-linkage.test.sql)
changes a recipe after a run is created and verifies run completion still uses
the snapshotted quantity. A second [SQL test](https://github.com/ravenslight2010/Production-assistant-v3/blob/11d9f118b9e6b2a758b0618687c4e03ca01fa724/db/0008-reviewed-die-defaults.test.sql)
updates reviewed die defaults and confirms an active run's snapshot is
unchanged.

Use [V1 importer lessons](v1-importer-lessons.md) for native units and family
semantics, and [the importer test map](importer-test-map.md) for executable
coverage. The approved V3 rules remain authoritative for exact identity,
formula handling, source-version changes, omission, private-data handling, and
no-mutation-before-Apply.

The broader generated [V1/V2/V3 feature guide](version-feature-guide.md) is
maintained from the V2 canonical capability catalog; do not edit its copies by
hand. Its V3 source pin is snapshot-bound, so recheck that catalog when the
cross-version guide is next regenerated.

## Private workbook evidence

The approved protected qualification remains the authority for fidelity over
the complete private workbook corpus and its cross-workbook relationships.
Public synthetic tests and aggregate-only reports do not prove private
workbook accuracy. Never commit or copy private workbooks, per-file
expectations, identifying workbook paths, or raw private failure output into
this repository.
