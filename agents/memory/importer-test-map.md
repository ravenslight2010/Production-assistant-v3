# V3 importer test map

Use this map alongside [V1 importer lessons](v1-importer-lessons.md) and
[Work on V3 importers](../skills/work-on-importers.md). Paths were checked against the current
V3 repository tree when this transfer was prepared; inspect current `main`
before relying on them.

## Deterministic parser and mapping tests

| Area | Source and tests | Existing coverage to preserve |
| --- | --- | --- |
| Source workbook parse | `core/source-workbook-import.mjs` and `core/source-workbook-import.test.mjs` | Supported layout and value extraction, row/cell provenance, duplicate identity, file/size bounds, formulas and cached values failing closed. |
| Setup catalog CSV | `core/setup-catalog-csv.mjs` and `core/setup-catalog-csv.test.mjs` | Header/layout validation, stable catalog identity, normalized fields, and explicit invalid-row handling. |
| General CSV import | `core/import-csv.mjs` and `core/import-csv.test.mjs` | Supported columns, strict value parsing, duplicates, invalid input, and row-level import semantics. |
| Schedule workbook | `core/schedule-workbook-import.mjs` and `core/schedule-workbook-import.test.mjs` | Explicit dates/day blocks, schedule normalization, unsupported templates, and no guessed schedule date. |
| Capacity workbook | `core/workbook-capacity-import.mjs` and `core/workbook-capacity-import.test.mjs` | Capacity/template mapping, strict source values, and unresolved unsupported layouts. |
| Private corpus boundary | `core/private-source-corpus.mjs`, `core/private-source-corpus.test.mjs`, and `core/source-workbook-corpus.test.mjs` | Manifest and corpus availability checks without committing workbooks or expected customer data. |
| Public generated corpus | `core/public-source-corpus.test.mjs` | Six ordinary `pnpm test` regressions for generated manifest accounting, parser counts and relationships, deterministic combined projection, schedule outcomes, station source pins, and dough/shipping values and citations. These synthetic fixtures are not private-workbook fidelity evidence. |

## End-to-end and database checks

- `e2e/setup-catalog.browser.test.mjs` exercises the manager setup-catalog flow
  in a browser with mocked APIs.
- `e2e/schedule.browser.test.mjs` exercises schedule import and review in a
  browser with mocked APIs.
- `server/schedule-api.test.mjs` covers schedule API contracts.
- `db/0021-source-workbook-parser-v2.test.sql` checks database behavior for
  source-workbook parser state.
- `db/0023-schedule-import-history.test.sql` checks schedule import history.
- `db/0007-approved-setup-catalogs.test.sql` and
  `db/0014-setup-catalog-editors.test.sql` cover setup catalog storage and
  edits.

Choose server/database suites by the code boundary changed; do not point these
tests at production. See `package.json` for current script definitions.

## Formula-backed dough yield — resolved

A synthetic XLSX check found that a formula-backed dough yield with a cached
display value was returned by `parseDoughCapacityWorkbook` as a numeric
`doughballYield`. **Resolved 2026-11-27** (merge of
`fix/formula-backed-dough-yields`, PR #7): the capacity parser now fails
closed on a formula-backed yield cell — `doughballYield: null`,
`displayedYield: null`, and `source.yieldIsFormula: true` — with regression
tests for both cached and uncached formula cells in
`core/workbook-capacity-import.test.mjs`. Keep any future parser-semantics
change paired with a regression in that suite.

## Synthetic importer scenario matrix

Use only synthetic workbooks generated in tests (for example with the existing XLSX helpers). Never check in customer workbooks, private corpus manifests, or expected customer rows. “Gap” means the current public tests do not prove the invariant; it is not evidence that the runtime already behaves correctly.

| Scenario | Synthetic input/change | Expected V3 behavior | Existing test evidence and remaining gap |
| --- | --- | --- | --- |
| Formula or cached result | Put a formula and cached display value in an otherwise supported source cell; repeat for a dough-capacity yield cell. | Do not treat a formula/cache as a literal. Keep unsupported values unresolved with a visible reason; never calculate a replacement. | `core/source-workbook-import.test.mjs` covers formula/cache rejection for source workbooks; `core/workbook-capacity-import.test.mjs` covers literal, missing, and formula-backed (cached and uncached) dough yields. |
| Blank cell vs omitted row | Compare two deterministic synthetic spec workbooks, with the second omitting a previously saved row. | Preserve blank/omitted as unresolved or absent; a missing row must not clear or delete previously saved/manual setup. | `core/source-workbook-import.test.mjs` proves the later workbook omits the row while retaining the other identity; `db/0022-combined-setup-review.test.sql` applies both revisions and asserts the omitted row and its values remain; `e2e/setup-catalog.browser.test.mjs` verifies Apply preserves a seeded saved row when the synthetic revision excludes it. |
| Units and decimal precision | Use explicit `lb`/`oz` labels, a decimal quantity such as `0.125`, and one mixed-unit table. | Preserve the source unit and supported decimal value; do not silently convert or round. Keep unsupported/mixed units review-only. | `core/source-workbook-import.test.mjs` asserts an explicit `lb` row remains exactly `0.125` and the mixed-unit sauce stays unresolved; `e2e/setup-catalog.browser.test.mjs` asserts the reviewed value remains exact after Apply; `db/0022-combined-setup-review.test.sql` asserts persisted JSONB `lbs` remains `0.125`. |
| Duplicate or ambiguous identity | Add duplicate source identities, or two catalog candidates with the same normalized name. | Reject duplicate source identity; link only a unique exact match. Leave ambiguous links unresolved for manager review; do not guess. | Covered by duplicate-identity checks in `core/source-workbook-import.test.mjs` and `core/workbook-capacity-import.test.mjs`, and duplicate-key checks in `core/setup-catalog-csv.test.mjs`. |
| Workbook changes after review | Stage a second synthetic workbook revision with a changed source hash, then apply only that reviewed revision. Separately change a source pin after a combined review is created. | A changed source creates a distinct staged review; staging must not mutate setup, and only the selected revision's explicit Apply may write. A stale combined review must reject either changed hash or parser version. | `e2e/setup-catalog.browser.test.mjs` now verifies changed-hash staging, no mutation before Apply, and explicit Apply of the new value. `db/0022-combined-setup-review.test.sql` asserts SQLSTATE `40001` for stale hash and parser pins. The browser stale-combined-review error presentation remains unverified. |
| Preview, staging, Apply, and retry | Preview a synthetic workbook, stage it, retry the exact request, then Apply once. | Preview and staging do not mutate setup. Exact retry does not duplicate imports. Only explicit Apply changes values and produces stable history/receipt. | Covered by the source-review and retry flow in `e2e/setup-catalog.browser.test.mjs` and Apply retry checks in `db/0007-approved-setup-catalogs.test.sql`. |
| Missing cross-workbook dependency | Import a spec that references a recipe absent from the companion synthetic workbook. | Keep the missing dependency visible; do not create an all-zero recipe stub or silently resolve it. | The combined-review browser scenario asserts the missing dough is visible and that individual Apply does not create a recipe preset; `db/0022-combined-setup-review.test.sql` applies a synthetic unresolved dependency and asserts no recipe preset or mix row was persisted. |

Keep parser assertions in the smallest relevant `core/*.test.mjs` suite. Use browser tests for review/Apply behavior and SQL tests for persisted state or revision fencing. Update the status column when a regression is added; never promote a gap to covered based only on parser preview output.

## Schedule importer scenario matrix

Use synthetic workbook bytes only. Schedule imports are separate from setup-catalog imports and from live run creation.

| Scenario | Synthetic input/change | Expected V3 behavior | Existing test evidence and remaining gap |
| --- | --- | --- | --- |
| Flat workbook date | Import a flat schedule with no date column, then review it without choosing a date. | Do not guess a date. Keep the rows unstageable until a manager selects a production date. | Covered by `core/schedule-workbook-import.test.mjs` flat-sheet test and the date control in `client/src/components/ScheduleImport.tsx`. |
| Multi-day blocks and formulas | Use explicit Excel date blocks, a formula-derived date header, a formula-backed target, a past date, and subtotal rows. | Preserve each valid row's date and source cells; formula values remain unresolved, past dates and subtotals are skipped with reasons. | Covered by day-block, formula-date, formula-value, and unsupported-target tests in `core/schedule-workbook-import.test.mjs`. |
| Product/setup/template mapping | Use one exact catalog match, an ambiguous product, and a row with an unavailable setup or template. | Only a unique supported match may prefill. Ambiguous or unavailable mappings stay unassigned and visible until review; invalid rows cannot be staged. | `e2e/schedule.browser.test.mjs` now asserts both ambiguous and unmatched product/template links stay blank, block staging, and require explicit manager selection before canonical staging. This remains mocked browser evidence; parser and SQL tests cover their separate boundaries. |
| Stage, reopen, and exact retry | Stage a reviewed multi-day import twice with the same request, then reopen canonical history. | Staging does not change any schedule; source hash, parser version, and row citations are retained; the exact retry returns the existing import. | Covered by `db/0023-schedule-import-history.test.sql` canonical staging, source pins, no-mutation, history, and retry assertions. |
| Per-date Apply and partial completion | Apply date A from a two-date import, leave date B staged, then apply B independently. | Each date has its own status and receipt; the first date can remain applied while the second is still staged. Do not claim an all-dates transaction. | Covered by `db/0023-schedule-import-history.test.sql` per-date Apply and counts. |
| Revision conflict | Change the confirmed schedule after review but before applying an imported date. | Reject stale Apply as a conflict; keep the current schedule and require refresh/review before retry. | Revision fencing is asserted in `db/0023-schedule-import-history.test.sql`; the browser schedule test also covers stale schedule edits. |
| Guarded Undo and live-run boundary | Apply rows that create new planned runs and update an existing planned run; change or remove one created run before Undo. | Undo removes only unchanged created rows. A changed/missing created row blocks partial removal; an updated pre-existing row is not reverted. Schedule import Apply/Undo must leave live runs unchanged. | Covered by `db/0023-schedule-import-history.test.sql`, including the live-run-count assertion. |

Use `core/schedule-workbook-import.test.mjs` for parsing/date semantics, `e2e/schedule.browser.test.mjs` for manager review behavior, and `db/0023-schedule-import-history.test.sql` for persisted revision, per-date, retry, and Undo invariants.

## Recommended regression chain

For a parser or importer behavior change, assert as much of this chain as
applies:

1. Exact source rows, units, and provenance produce the intended parse result.
2. Exact unique identities link; near/ambiguous identities remain reviewable
   and unresolved.
3. Unsupported formulas/layouts fail closed with a visible reason.
4. Staging is non-mutating and displays omitted values as omitted, not deletes.
5. Apply is explicit, revision-fenced, idempotent, and returns a stable
   receipt.
6. Reloaded setup matches the applied result without overwriting
   unrelated/manual values.

`pnpm test` runs core/server/web/agent unit tests. Use `pnpm test:browser` for
browser journeys and `pnpm test:db` for real-Postgres SQL behavior. The
private-corpus suite requires separately provisioned files; never copy them
into Git to make a test pass.
