# V1 / V2 / V3 Feature Guide

> Catalog revision 2026-11-28.1 · compared 2026-11-28.
> This is a comparison of the pinned GitHub snapshots below, not a claim about uncommitted workspace changes or production readiness.
> Schema/generator contract: 2. Generated from the V2 canonical capability catalog; do not edit either guide copy by hand.

## Source snapshots

| Version | Repository | Audited commit |
|---|---|---|
| V1 | [ravenslight2010/Production-run-calculator](https://github.com/ravenslight2010/Production-run-calculator) | [`8769908bc25f5ed05943d1a2e50f34dee108b91a`](https://github.com/ravenslight2010/Production-run-calculator/commit/8769908bc25f5ed05943d1a2e50f34dee108b91a) |
| V2 | [ravenslight2010/Replit-v2-main](https://github.com/ravenslight2010/Replit-v2-main) | [`b28f1264fa27b28013aca1f8339836908650bd8e`](https://github.com/ravenslight2010/Replit-v2-main/commit/b28f1264fa27b28013aca1f8339836908650bd8e) |
| V3 | [ravenslight2010/Production-assistant-v3](https://github.com/ravenslight2010/Production-assistant-v3) | [`fe25508213e53cc0af0850f1bedb72d81ff51813`](https://github.com/ravenslight2010/Production-assistant-v3/commit/fe25508213e53cc0af0850f1bedb72d81ff51813) |

The comparison revision for V2 is the selected GitHub `Replit-v2-main` snapshot; it may differ from the current V2 workspace. V3's original source-lineage pins are historical provenance and are not substituted for the V3 comparison revision above.

## How to read the statuses

- **Present** — a user-facing workflow is represented by implementation source at this revision.
- **Partial** — only part of the workflow, a limited source family, or an API/shell without complete user-facing coverage is present.
- **Missing** — no implementation for the workflow was found in the audited source tree; this does not mean the feature was never discussed.
- **Not verified** — available evidence is insufficient to classify the implementation confidently.
- **Evidence** describes source/test layers, not certification. A passing test does not establish physical-device, production, or full corpus qualification.
- **Strongest** is the best-supported end-to-end user outcome under correctness and safety constraints. A tie or no-winner is used when no single version is defensible.
- Decision, release scope, implementation status, and per-version availability are separate. Historical presence does not approve a feature for a later version.
- **Intentionally excluded** is shown separately from availability: no implementation is expected under that version's approved boundary.
- A source/test link identifies where to investigate, not proof of a successful execution. No product/browser/database suite was rerun for this documentation comparison.

## At-a-glance matrix

| Capability | V1 | V2 | V3 | Strongest |
|---|---|---|---|---|
| [Staff sign-in and role-based access](#cap-identity-roles) | Present ([details](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/pages/auth.tsx)) | Present ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/auth-api.mjs)) | Present ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/client/src/pages/AuthPage.tsx)) | V3 |
| [Staff password recovery](#cap-staff-recovery) | Present ([details](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/ChangePasswordCard.tsx)) | Partial ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/db/0009-staff-password-resets.sql)) | Partial ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/client/src/components/ChangePasswordDialog.tsx)) | V1 |
| [Safe V1-to-V2 cutover boundary](#cap-cutover-boundary) | Not verified | Partial ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/db/0001-run-control.sql)) | Partial ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/replit.md)) | NONE |
| [Restricted read-only V1 history archive](#cap-v1-readonly-archive) | Not verified | Missing ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/research/v1-to-v2.md)) | Missing ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/agents/memory/v1-profile-to-v3-runs.md)) | NONE |
| [Accessible responsive operations](#cap-accessibility-responsive) | Partial ([details](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/live-stations/LiveDoughTabContent.tsx)) | Partial ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/web/index.html)) | Partial ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/client/src/index.css)) | TIE |
| [AI-assisted import matching](#cap-ai-import-matching) | Present ([details](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/matchImport.ts)) | Not verified ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/research/v1-import-source-matrix.md)) | Excluded ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/agents/AGENTS.md)) | NONE |
| [AI operational assistance](#cap-ai-operational-assistance) | Present ([details](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/aiSummary.ts)) | Not verified ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/research/gaps.md)) | Excluded ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/agents/AGENTS.md)) | NONE |
| [Cast production status to screens](#cap-cast-screens) | Partial ([details](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/ScreenModeView.tsx)) | Not verified ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/research/NEXT-PHASE-HANDOFF.md)) | Missing ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/research/feature-matrix.md)) | V1 |
| [Scheduled recurring imports](#cap-import-scheduling) | Missing | Missing ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/research/NEXT-PHASE-HANDOFF.md)) | Missing ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/agents/memory/v1-profile-to-v3-runs.md)) | NONE |
| [Reported issue and incident queue](#cap-incident-queue) | Present ([details](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/ReportIssueDialog.tsx)) | Missing ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/research/NEXT-PHASE-HANDOFF.md)) | Missing ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/research/feature-matrix.md)) | V1 |
| [Native mobile application](#cap-native-mobile) | Not verified ([details](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/.agents/memory/web-mobile-parity.md)) | Not verified ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/research/NEXT-PHASE-HANDOFF.md)) | Missing ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/replit.md)) | NONE |
| [Proactive notification preferences](#cap-notification-preferences) | Present ([details](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/notificationPrefs.ts)) | Missing ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/research/NEXT-PHASE-HANDOFF.md)) | Missing ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/research/feature-matrix.md)) | V1 |
| [Sandbox operating mode](#cap-sandbox-mode) | Present ([details](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/api-server/src/lib/sandbox.ts)) | Missing ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/research/NEXT-PHASE-HANDOFF.md)) | Missing ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/research/feature-matrix.md)) | V1 |
| [Typed capacity workbook import](#cap-import-capacity) | Partial ([details](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/recipeGuideImport.ts)) | Present ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/workbook-capacity-import.mjs)) | Present ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/workbook-capacity-import.mjs)) | V3 |
| [Cheese mix specification import](#cap-import-cheese) | Present ([details](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/cheeseImport.ts)) | Present ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/source-workbook-import.mjs)) | Present ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/source-workbook-import.mjs)) | V1 |
| [Mixed-file and combined setup review](#cap-import-combined-review) | Present ([details](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/mixedImportQueue.ts)) | Partial ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/source-workbook-import.mjs)) | Present ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/combined-setup-review.mjs)) | V3 |
| [Strict setup CSV import](#cap-import-csv) | Not verified | Present ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/import-csv.mjs)) | Present ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/import-csv.mjs)) | V3 |
| [Dough guide import](#cap-import-dough) | Present ([details](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/recipeGuideImport.ts)) | Present ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/source-workbook-import.mjs)) | Present ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/source-workbook-import.mjs)) | V3 |
| [Import history, reopen, retry and undo](#cap-import-history) | Present ([details](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/importHistory.ts)) | Present ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/import-csv.mjs)) | Present ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/client/src/pages/SetupPage.tsx)) | V3 |
| [Premix workbook import](#cap-import-premix) | Present ([details](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/premixImport.ts)) | Present ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/source-workbook-import.mjs)) | Present ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/source-workbook-import.mjs)) | V3 |
| [Sauce guide import](#cap-import-sauce) | Present ([details](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/recipeGuideImport.ts)) | Present ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/source-workbook-import.mjs)) | Present ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/source-workbook-import.mjs)) | V3 |
| [Shipping guide import](#cap-import-shipping) | Present ([details](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/shippingImport.ts)) | Present ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/workbook-capacity-import.mjs)) | Present ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/workbook-capacity-import.mjs)) | V3 |
| [Specification workbook import](#cap-import-spec) | Present ([details](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/parseSpecSheet.ts)) | Present ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/source-workbook-import.mjs)) | Present ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/source-workbook-import.mjs)) | V3 |
| [Reviewed schedule workbook import](#cap-schedule-import) | Present ([details](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/importScheduleReview.ts)) | Present ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/schedule-workbook-import.mjs)) | Present ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/schedule-workbook-import.mjs)) | V3 |
| [Finished-case corrections](#cap-finished-goods) | Partial ([details](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/InventoryTab.tsx)) | Missing ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/research/NEXT-PHASE-HANDOFF.md)) | Partial ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/run-outcome-service.mjs)) | V1 |
| [Freezer pulls and cycle counts](#cap-freezer-cycle-counts) | Present ([details](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/freezerPull.ts)) | Partial ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/inventory-api.mjs)) | Partial ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/db/0011-cycle-counts-freezer-pull.sql)) | V1 |
| [Warehouse inventory and opening counts](#cap-inventory-ledger) | Present ([details](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/inventoryShared.ts)) | Present ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/inventory-api.mjs)) | Present ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/server/inventory-api.mjs)) | V3 |
| [Preparation and premix inventory](#cap-prep-mix-stock) | Present ([details](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/mixes.ts)) | Present ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/mix-plan.mjs)) | Present ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/client/src/pages/MixPlanPage.tsx)) | V3 |
| [Run consumption and inventory receipt](#cap-run-consumption) | Present ([details](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/inventoryShared.ts)) | Present ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/inventory-api.mjs)) | Present ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/run-outcome-service.mjs)) | TIE |
| [Run substitutions](#cap-substitutions) | Present ([details](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/substitutionState.ts)) | Present ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/qc-api.mjs)) | Present ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/client/src/components/SubstitutionManager.tsx)) | V2 |
| [Export warehouse records](#cap-warehouse-export) | Not verified | Present ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/web/inventory-export.mjs)) | Missing ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/research/feature-matrix.md)) | V2 |
| [Manager action queue and operational history](#cap-manager-operations) | Present ([details](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/DataHealthWorkspace.tsx)) | Partial ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/web/manager-operations.js)) | Partial ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/client/src/pages/StaffPage.tsx)) | V1 |
| [Manager operational diagnostics](#cap-operational-diagnostics) | Present ([details](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/syncDiagnostics.ts)) | Present ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/manager-diagnostics-api.mjs)) | Partial ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/server/worker-health.mjs)) | V2 |
| [Run history and operational reports](#cap-run-history-reporting) | Present ([details](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/completedHistorySync.ts)) | Present ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/web/manager-operations.js)) | Partial ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/run-outcome-service.mjs)) | V1 |
| [Isolated V2 deployment and worker](#cap-deployment-boundary) | Not verified | Partial ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/main.mjs)) | Partial ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/replit.md)) | NONE |
| [Operational make-day mix plan](#cap-mix-plan) | Present ([details](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/mixPresets.ts)) | Present ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/mix-plan.mjs)) | Present ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/mix-planning.mjs)) | V3 |
| [Run-to-time and live line timing](#cap-run-time-planning) | Present ([details](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/runToTime.ts)) | Missing ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/research/NEXT-PHASE-HANDOFF.md)) | Present ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/run-to-time-service.mjs)) | V3 |
| [Dated schedule and run planning](#cap-schedule-planning) | Present ([details](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/scheduledDays.ts)) | Present ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/schedule-planning.mjs)) | Present ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/schedule-planning.mjs)) | V3 |
| [Automatic station progress](#cap-automatic-tracking) | Present ([details](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/hooks/useAutoTrack.ts)) | Present ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/station-auto-track-worker.mjs)) | Present ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/station-auto-track-worker.mjs)) | TIE |
| [Production rule checks](#cap-production-rules) | Present ([details](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/productionRules.ts)) | Present ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/db/0008-production-rule-enforcement.sql)) | Partial ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/db/0008-production-rule-enforcement.sql)) | V2 |
| [Production station workflows](#cap-production-stations) | Present ([details](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/live-stations/LiveRunTabContent.tsx)) | Present ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/station-workflows.mjs)) | Present ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/client/src/components/RunOperationalTabs.tsx)) | TIE |
| [Canonical production run lifecycle](#cap-run-lifecycle) | Present ([details](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/hooks/useRunLifecycleManager.ts)) | Present ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/run-lifecycle.mjs)) | Present ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/run-lifecycle.mjs)) | V3 |
| [Actual output and waste capture](#cap-run-outcomes) | Partial ([details](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/completedHistorySync.ts)) | Partial ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/run-service.mjs)) | Present ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/client/src/components/RunOutcomePanel.tsx)) | V3 |
| [Stoppages and operational notes](#cap-run-stoppages) | Present ([details](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/live-stations/LiveStoppagesTabContent.tsx)) | Partial ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/run-lifecycle.mjs)) | Present ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/client/src/components/RunOperationalTabs.tsx)) | V3 |
| [Allergen review and run visibility](#cap-allergen-evidence) | Present ([details](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/IngredientAllergenMappingManager.tsx)) | Present ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/qc-api.mjs)) | Not verified ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/qc-service.mjs)) | V1 |
| [QC checkpoints and review flags](#cap-qc-checkpoints) | Present ([details](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/QcPlanningView.tsx)) | Present ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/qc-api.mjs)) | Partial ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/client/src/components/QcRunVerification.tsx)) | V2 |
| [Run-linked quality records](#cap-qc-evidence) | Present ([details](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/QcWorkflowTab.tsx)) | Present ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/qc-api.mjs)) | Partial ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/qc-service.mjs)) | V1 |
| [Safe application updates](#cap-app-updates) | Present ([details](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/pwaUpdateChecks.ts)) | Present ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/web/service-worker.js)) | Partial ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/web/service-worker.js)) | V1 |
| [Shared runs and read-only offline access](#cap-multidevice-offline) | Present ([details](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/storage.ts)) | Present ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/web/service-worker.js)) | Present ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/web/service-worker.js)) | TIE |
| [Offline write access](#cap-offline-writes) | Present ([details](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/storage.ts)) | Excluded ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/research/gaps.md)) | Excluded ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/research/feature-matrix.md)) | V1 |
| [Reviewed die and line defaults](#cap-die-defaults) | Present ([details](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/dieDefaults.ts)) | Present ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/die-defaults.mjs)) | Present ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/die-defaults.mjs)) | V3 |
| [Recipe and specification export](#cap-export-recipes) | Present ([details](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/specExport.ts)) | Not verified ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/research/NEXT-PHASE-HANDOFF.md)) | Missing ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/research/feature-matrix.md)) | V1 |
| [Review missing setup values](#cap-fill-missing) | Present ([details](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/fillMissing.ts)) | Not verified ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/research/v1-to-v2.md)) | Present ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/fill-missing-scan-service.mjs)) | V3 |
| [Linked recipe and formula management](#cap-recipe-management) | Present ([details](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/NamedRecipesManager.tsx)) | Partial ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/setup-catalog-csv.mjs)) | Partial ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/client/src/components/CatalogRecordEditor.tsx)) | V1 |
| [Reviewed production setup catalog](#cap-setup-catalog) | Present ([details](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/SetupProfileEditor.tsx)) | Present ([details](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/setup-catalog-csv.mjs)) | Present ([details](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/setup-catalog-csv.mjs)) | V3 |

## How setup becomes a run

1. **Read and stage source data.** A product/spec workbook establishes product identity and references; specialized dough, sauce, cheese, premix/mix, shipping/capacity, and schedule files have separate source semantics. The recommended setup review order is spec → dough/sauce → premix → cheese → shipping; schedule imports remain separate. Preview is not proof of a committed setup change.
2. **Review and apply setup.** Managers resolve supported identity links and conflicts, then explicitly apply setup/recipe changes. In V3 the process is deterministic, versioned by source hash/parser version, and missing rows do not imply deletion; no V1 AI matching or alias-learning behavior is carried forward automatically.
3. **Plan production.** A V1-style profile is a useful mental model. V3 represents that setup across product, production setup, recipe links/definitions, warehouses, and run templates; a schedule import creates dated planned rows, not live runs.
4. **Create a run snapshot.** The selected product, production setup, date, target, recipes, and warehouse are validated and frozen into the run. Later master-data edits do not silently rewrite an already-created run.
5. **Operate and close.** Station progress and run commands update the run; completion records the outcome and inventory receipt/consumption where supported. QC, reports, and follow-up history are separate workflows and are not implied by a successful run.

V1 profiles, V2 setup catalogs, and V3 catalogs are not identical data models. Use the capability details below to see each version's implementation links and limits.

### Ownership by version

| Step | V1 | V2 | V3 |
|---|---|---|---|
| Product setup | Brand/flavor profile plus named recipe pools | Reviewed product, recipe and production-setup catalogs | Reviewed product, recipe and production-setup catalogs; not a single profile object |
| Import review | Specialized dialogs, learned matching/aliases where supported | Strict CSV and deterministic workbook preview into reviewed imports | Deterministic source-cited imports plus canonical combined review; no runtime AI |
| Schedule | Dated local/shared planned runs; today/live reconciliation has separate rules | Date-scoped canonical planned schedule | Canonical planned schedule with per-date import Apply; does not create live runs |
| Create and operate | Profile-derived run values with sync/reconciliation | Server freezes selected setup and warehouse; revision-fenced commands | Server freezes selected setup and warehouse; operational tabs send commands and render server reads |
| Automatic progress | Client tracking and server/sync reconciliation | Leased background worker | Leased background worker |
| Completion/history | Live finalization, inventory and completed-history/report surfaces | Atomic lifecycle/consumption receipt and bounded manager report | Outcome command and inventory linkage; broader reports remain partial |

### Import semantics to preserve

- Spec applicator amounts are per-pizza values; cheese/mix recipe batch pounds and premix per-pizza ounces are different quantities. Preserve source units and citations instead of converting by guesswork.
- Dough capacity/yield, doughball weight, tray count, and recipe ingredient amounts are separate facts. Unsupported or formula-backed values remain unresolved under V3's approved rules; cached spreadsheet values are not an approved derivation.
- Sauce and Frontline refer to the same recipe family in the V1 workflow. Purchased ready-made ingredients must not be invented as all-zero batch recipes.
- Recipe identity, product identity, and a station-slot assignment are separate links. An ambiguous name is not an exact unique match; absent specialized rows do not authorize deletion or stub creation.
- Schedule workbook import is distinct from recurring automatic imports. Flat schedules need a selected date; explicit day blocks retain their dates. Apply creates planned schedule entries, not started production runs.
- Full private-corpus qualification is an independently retained test boundary. The V3 source documents local qualification, but this guide neither includes customer workbooks nor reruns or certifies that private evidence.

### Areas that need narrower verification

The station row groups Line, Dough, Cheese, Pepperoni, Sauce, Frontline and Packaging. V1's specialized station components, V2's station workflow service, and V3's command-backed operational tabs are linked there; one station's evidence must not be taken as proof of all station calculations.

Identity evidence includes staff administration, session revocation and facility scope. Invitations and forgotten-password recovery are not interchangeable with a signed-in password change. QC evidence likewise separates literal label/date-code observations, reviewed targets, run verification, allergen visibility, and any safety certification: none is implied by the others.

Inventory evidence groups opening counts, lots, movements, transfers and preparation. Freezer pull/surplus, cycle-count application, substitution adjustments and finished-case corrections are separately bounded below. Do not infer one from a generic inventory API.

## Capability details

<a id="cap-identity-roles"></a>

### CAP-IDENTITY-ROLES — Staff sign-in and role-based access

**Category:** Access · **Inherited V2 decision:** approved · **Inherited V2 release scope:** current · **Legacy catalog delivery record:** implemented

**Purpose:** Staff sign in to the production tool and receive only the actions allowed by their server-verified role.

**Strongest version:** V3 — V3 provides the strongest explicit facility-scoped server boundary in the audited snapshots, with database and API regression coverage.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Present** | Staff sign-in and role surfaces are implemented in the V1 web app. | [auth.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/pages/auth.tsx), [roleSurfaceAccess.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/roleSurfaceAccess.ts) | [roleSurfaceAccess.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/roleSurfaceAccess.test.ts), [auth.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/api-server/src/lib/auth.test.ts) | No related source linked. | source, unit |
| V2 · **Present** | V2 has dedicated staff auth, role equivalents, and server-side session checks. | [auth-api.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/auth-api.mjs), [auth-adapter.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/auth-adapter.mjs), [0007-staff-role-equivalents.sql](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/db/0007-staff-role-equivalents.sql) | [auth-api.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/auth-api.test.mjs), [auth-adapter.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/auth-adapter.test.mjs), [0007-staff-role-equivalents.test.sql](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/db/0007-staff-role-equivalents.test.sql) | No related source linked. | source, unit, database |
| V3 · **Present** | V3 uses fresh staff accounts, facility-scoped capabilities, and server-owned sessions. | [AuthPage.tsx](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/client/src/pages/AuthPage.tsx), [auth-api.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/server/auth-api.mjs), [0002-staff-auth.sql](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/db/0002-staff-auth.sql) | [auth-api.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/server/auth-api.test.mjs), [0002-staff-auth.test.sql](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/db/0002-staff-auth.test.sql) | No related source linked. | source, unit, database |

**Approved behavior:** Authorization derives from verified server identity, not browser-supplied actor or facility values. V2 sessions are separate from V1 sessions.
**Open decisions:** Any future account/role transfer needs an explicit mapping and separate rehearsal approval.

**Inherited V2 acceptance record (not rerun for this guide):**
- `auth-role-gate`: A staff session can use permitted routes while unauthorized roles are denied server-side. — **PASS (auth-test)**
- `auth-fresh-session`: A V2 session does not reuse V1 session material. — **PASS (handoff)**

---

<a id="cap-staff-recovery"></a>

### CAP-STAFF-RECOVERY — Staff password recovery

**Category:** Access · **Inherited V2 decision:** approved · **Inherited V2 release scope:** current · **Legacy catalog delivery record:** in-progress

**Purpose:** Staff request account recovery and managers approve or deny it without exposing recovery secrets.

**Strongest version:** V1 — V1 has the most complete end-user request and manager approval journey; V2/V3 implement only foundations or password change.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Present** | V1 has password reset request, approval, and account recovery routes. | [ChangePasswordCard.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/ChangePasswordCard.tsx), [passwordResets.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/api-server/src/lib/passwordResets.ts), [auth.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/api-server/src/routes/auth.ts) | [passwordReset.integration.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/api-server/src/routes/passwordReset.integration.test.ts), [forgotPasswordRateLimit.integration.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/api-server/src/routes/forgotPasswordRateLimit.integration.test.ts) | No related source linked. | source, integration |
| V2 · **Partial** | V2 has password-reset schema foundations but the complete authenticated request/approval workflow is not evidenced. | [0009-staff-password-resets.sql](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/db/0009-staff-password-resets.sql), [auth-api.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/auth-api.mjs) | [0009-staff-password-resets.test.sql](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/db/0009-staff-password-resets.test.sql), [auth-api.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/auth-api.test.mjs) | [NEXT-PHASE-HANDOFF.md](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/research/NEXT-PHASE-HANDOFF.md) | source, unit, database |
| V3 · **Partial** | V3 supports staff password changes, but no separate forgotten-password/manager-approved recovery flow is present. | [ChangePasswordDialog.tsx](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/client/src/components/ChangePasswordDialog.tsx), [auth-api.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/server/auth-api.mjs) | [auth-api.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/server/auth-api.test.mjs) | [feature-matrix.md](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/research/feature-matrix.md) | source, unit |

**Approved behavior:** Requests do not reveal arbitrary username existence. Recovery is short-lived, single-use, and revokes old sessions as defined. Recovery codes never appear in logs or ordinary history.
**Open decisions:** No email/SMS or external identity provider is approved by this scope.

**Inherited V2 acceptance record (not rerun for this guide):**
- `recovery-replay`: Recovery expires and cannot be replayed after successful use. — **no result recorded**
- `recovery-session`: Approval, denial, and password change preserve the accepted session-revocation policy. — **no result recorded**

---

<a id="cap-cutover-boundary"></a>

### CAP-CUTOVER-BOUNDARY — Safe V1-to-V2 cutover boundary

**Category:** Data and operations · **Inherited V2 decision:** approved · **Inherited V2 release scope:** current · **Legacy catalog delivery record:** blocked

**Purpose:** V2 begins with approved setup/identity decisions and a fresh physical count, without implying historical data recovery.

**Strongest version:** NONE — This is a policy/cutover boundary, not a comparable user feature; evidence describes separation, not a tested migration of V1 history.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Not verified** | This comparison does not treat V1 runtime data as a portable cutover package. | No implementation path found at this revision. | No test path linked at this revision. | No related source linked. | None recorded |
| V2 · **Partial** | V2 records a fresh-start and no-history-recovery boundary in its migration and handoff guidance. | [0001-run-control.sql](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/db/0001-run-control.sql) | [0001-run-control.test.sql](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/db/0001-run-control.test.sql) | [v1-to-v2.md](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/research/v1-to-v2.md), [gaps.md](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/research/gaps.md) | source, database |
| V3 · **Partial** | V3 documents fresh accounts and separate production database setup; no automatic V1 data transfer is present. | [replit.md](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/replit.md) | [0001-run-control.test.sql](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/db/0001-run-control.test.sql) | [v1-profile-to-v3-runs.md](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/agents/memory/v1-profile-to-v3-runs.md) | source, database |

**Approved behavior:** Fresh sign-in is required. Opening inventory comes from a new physical count. No V1 production history or credential/session material is imported by this catalog task.
**Open decisions:** Actual transfer mappings, source/destination authorization, archive retention, and cutover timing are not decided here.

**Inherited V2 acceptance record (not rerun for this guide):**
- `cutover-fresh-count`: Any authorized cutover uses a reviewed new physical count rather than V1 balances. — **NOT RUN (handoff)**
- `cutover-exclusions`: No V1 run history, sessions, or reset tokens enter V2. — **no result recorded**

---

<a id="cap-v1-readonly-archive"></a>

### CAP-V1-READONLY-ARCHIVE — Restricted read-only V1 history archive

**Category:** Data and operations · **Inherited V2 decision:** candidate · **Inherited V2 release scope:** none · **Legacy catalog delivery record:** not-started

**Purpose:** Explore whether an authorized, restricted read-only archive should preserve access to V1 history after cutover.

**Strongest version:** NONE — The archive remains a candidate, not a shipped feature; the source repositories do not establish an approved archive design.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Not verified** | V1 is the source application, not a restricted V1-history archive. | No implementation path found at this revision. | No test path linked at this revision. | No related source linked. | None recorded |
| V2 · **Missing** | No restricted V1 archive is implemented in the V2 namespace. | No implementation path found at this revision. | No test path linked at this revision. | [v1-to-v2.md](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/research/v1-to-v2.md), [gaps.md](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/research/gaps.md) | source |
| V3 · **Missing** | No V1-history archive or credential/data transfer exists in V3. | No implementation path found at this revision. | No test path linked at this revision. | [v1-profile-to-v3-runs.md](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/agents/memory/v1-profile-to-v3-runs.md) | source |

**Approved behavior:** None recorded; this remains a candidate or non-requirement.
**Open decisions:** Decide whether an archive is needed, who may access it, and how long it may be retained.

---

<a id="cap-accessibility-responsive"></a>

### CAP-ACCESSIBILITY-RESPONSIVE — Accessible responsive operations

**Category:** Experience · **Inherited V2 decision:** approved · **Inherited V2 release scope:** current · **Legacy catalog delivery record:** in-progress

**Purpose:** Production and manager controls remain operable across supported web viewport sizes and assistive interaction needs.

**Strongest version:** TIE — All three have only bounded evidence here. V3 has the clearest targeted accessibility tests, while V1/V2 have responsive workflow coverage; no snapshot has a complete audit.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Partial** | V1 has responsive station/QC browser journeys, but this is not a full accessibility audit. | [LiveDoughTabContent.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/live-stations/LiveDoughTabContent.tsx) | [station-handoff-responsive.spec.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/e2e/station-handoff-responsive.spec.ts), [qc-allergen-activity-responsive.spec.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/e2e/qc-allergen-activity-responsive.spec.ts) | No related source linked. | source, browser |
| V2 · **Partial** | V2 has responsive static web UI and browser checks, but full assistive/accessibility coverage is not established. | [index.html](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/web/index.html), [styles.css](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/web/styles.css) | [service-worker-migration.browser.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/e2e/service-worker-migration.browser.test.mjs) | No related source linked. | source, browser |
| V3 · **Partial** | V3 has responsive screens and targeted QC accessibility/visual browser checks, not a whole-app accessibility audit. | [index.css](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/client/src/index.css), [QcRunVerification.tsx](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/client/src/components/QcRunVerification.tsx) | [qc-accessibility.browser.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/e2e/qc-accessibility.browser.test.mjs), [qc-visual.browser.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/e2e/qc-visual.browser.test.mjs), [schedule.browser.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/e2e/schedule.browser.test.mjs) | No related source linked. | source, browser |

**Approved behavior:** Status is not conveyed by color alone. Responsive emulation is not labeled as physical-device or screen-reader proof.
**Open decisions:** Physical Android/iOS and screen-reader verification remain unrun where noted.

**Inherited V2 acceptance record (not rerun for this guide):**
- `responsive-workflow`: Key workflows remain reachable at desktop, phone, and tablet viewport sizes. — **no result recorded**
- `device-evidence-label`: Browser emulation is not reported as physical device evidence. — **PASS (handoff)**

---

<a id="cap-ai-import-matching"></a>

### CAP-AI-IMPORT-MATCHING — AI-assisted import matching

**Category:** Future candidate · **Inherited V2 decision:** candidate · **Inherited V2 release scope:** none · **Legacy catalog delivery record:** not-started

**Purpose:** Explore optional suggestions for linking imported names to known production setup records.

**Strongest version:** NONE — V1 is the historical implementation, but AI import matching remains an unapproved candidate and V3 explicitly excludes it; no product-safe winner is declared.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Present** | V1 includes AI import matching plus correction/alias learning paths. | [matchImport.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/matchImport.ts), [premixMatch.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/premixMatch.ts), [aiMatchImport.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/api-server/src/routes/aiMatchImport.ts) | [aiMatchImport.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/api-server/src/routes/aiMatchImport.test.ts), [specImport.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/specImport.test.ts) | No related source linked. | source, unit |
| V2 · **Not verified** | AI matching exists in co-located legacy source, but a V2-specific import-matching workflow is not verified. | No implementation path found at this revision. | No test path linked at this revision. | [v1-import-source-matrix.md](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/research/v1-import-source-matrix.md) | source |
| V3 · **Intentionally excluded** | V3 deliberately uses deterministic no-AI import behavior; it does not auto-suggest or learn import aliases. | No implementation path found at this revision. | No test path linked at this revision. | [AGENTS.md](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/agents/AGENTS.md), [work-on-importers.md](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/agents/skills/work-on-importers.md) | source |

**Approved behavior:** None recorded; this remains a candidate or non-requirement.
**Open decisions:** Decide whether suggestions are valuable and define privacy, source authorization, evaluation, and no-auto-apply boundaries.

---

<a id="cap-ai-operational-assistance"></a>

### CAP-AI-OPERATIONAL-ASSISTANCE — AI operational assistance

**Category:** Future candidate · **Inherited V2 decision:** candidate · **Inherited V2 release scope:** none · **Legacy catalog delivery record:** not-started

**Purpose:** Explore whether AI-generated operational advice, anomaly detection, or insights should be offered.

**Strongest version:** NONE — No approved cross-version AI requirement or comparable safety evaluation exists, so the historical V1 implementation is not ranked as the best successor.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Present** | V1 includes AI operational Q&A, summaries, proactive assistance, and related tools. | [aiSummary.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/aiSummary.ts), [aiAnomaly.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/aiAnomaly.ts), [aiMemory.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/aiMemory.ts) | [aiMemory.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/aiMemory.test.ts), [aiCorrections.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/aiCorrections.test.ts) | No related source linked. | source, unit |
| V2 · **Not verified** | AI assistance exists in repository-level legacy artifacts, but V2-specific behavior and authorization are not covered by this comparison. | No implementation path found at this revision. | No test path linked at this revision. | [gaps.md](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/research/gaps.md) | source |
| V3 · **Intentionally excluded** | V3 explicitly excludes runtime AI; no AI operational assistant is present in its audited source tree. | No implementation path found at this revision. | No test path linked at this revision. | [AGENTS.md](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/agents/AGENTS.md) | source |

**Approved behavior:** None recorded; this remains a candidate or non-requirement.
**Open decisions:** Define user value, source authorization, privacy/retention, evaluation, and whether advice can affect production decisions.

---

<a id="cap-cast-screens"></a>

### CAP-CAST-SCREENS — Cast production status to screens

**Category:** Future candidate · **Inherited V2 decision:** candidate · **Inherited V2 release scope:** none · **Legacy catalog delivery record:** not-started

**Purpose:** Explore a separate read-only floor display for production status.

**Strongest version:** V1 — V1 has a real presentation mode and cast-specific source/tests, though deployment/device coverage remains unverified.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Partial** | V1 has a presentation/cast guidance layer and display support; full device interoperability is not established here. | [ScreenModeView.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/ScreenModeView.tsx), [usePresentationCast.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/hooks/usePresentationCast.ts) | [usePresentationCast.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/hooks/usePresentationCast.test.ts), [castGuidance.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/castGuidance.test.ts) | No related source linked. | source, unit |
| V2 · **Not verified** | The V2-specific product snapshot does not establish an independently supported cast-display workflow. | No implementation path found at this revision. | No test path linked at this revision. | [NEXT-PHASE-HANDOFF.md](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/research/NEXT-PHASE-HANDOFF.md) | source |
| V3 · **Missing** | V3 has no cast/screen presentation workflow in the audited source tree. | No implementation path found at this revision. | No test path linked at this revision. | [feature-matrix.md](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/research/feature-matrix.md) | source |

**Approved behavior:** None recorded; this remains a candidate or non-requirement.
**Open decisions:** Whether a shared display is needed and what information it may show.

---

<a id="cap-import-scheduling"></a>

### CAP-IMPORT-SCHEDULING — Scheduled recurring imports

**Category:** Future candidate · **Inherited V2 decision:** candidate · **Inherited V2 release scope:** none · **Legacy catalog delivery record:** not-started

**Purpose:** Explore applying a recurring source on a schedule after a recurring source and safe workflow are established.

**Strongest version:** NONE — This candidate has no verified implementation in any snapshot; do not confuse schedule planning/import with recurring importer automation.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Missing** | No recurring importer scheduler that stages and applies source files on a schedule was identified. | No implementation path found at this revision. | No test path linked at this revision. | No related source linked. | None recorded |
| V2 · **Missing** | No V2-specific recurring import scheduler was found; schedule workbook import is a separate feature. | No implementation path found at this revision. | No test path linked at this revision. | [NEXT-PHASE-HANDOFF.md](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/research/NEXT-PHASE-HANDOFF.md) | source |
| V3 · **Missing** | V3 schedule import is a reviewed planned-run workflow, not recurring setup-file ingestion. | No implementation path found at this revision. | No test path linked at this revision. | [v1-profile-to-v3-runs.md](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/agents/memory/v1-profile-to-v3-runs.md) | source |

**Approved behavior:** None recorded; this remains a candidate or non-requirement.
**Open decisions:** Confirm a recurring source, asynchronous authorization model, and recovery requirements before approving scope.

---

<a id="cap-incident-queue"></a>

### CAP-INCIDENT-QUEUE — Reported issue and incident queue

**Category:** Future candidate · **Inherited V2 decision:** candidate · **Inherited V2 release scope:** none · **Legacy catalog delivery record:** not-started

**Purpose:** Explore a manager workflow for reviewing and tracking reported operational issues.

**Strongest version:** V1 — V1 is the only audited version with both issue intake and a manager-facing incident queue.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Present** | V1 has issue submission and a manager incident queue with status handling. | [ReportIssueDialog.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/ReportIssueDialog.tsx), [IncidentsTab.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/IncidentsTab.tsx), [incidents.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/api-server/src/routes/incidents.ts) | [ReportIssueDialog.test.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/ReportIssueDialog.test.tsx), [IncidentsTab.test.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/IncidentsTab.test.tsx), [incidents.integration.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/api-server/src/routes/incidents.integration.test.ts) | No related source linked. | source, unit, integration |
| V2 · **Missing** | No V2-specific issue intake and manager incident queue were found. | No implementation path found at this revision. | No test path linked at this revision. | [NEXT-PHASE-HANDOFF.md](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/research/NEXT-PHASE-HANDOFF.md) | source |
| V3 · **Missing** | V3 has no incident intake or manager incident queue in the audited source tree. | No implementation path found at this revision. | No test path linked at this revision. | [feature-matrix.md](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/research/feature-matrix.md) | source |

**Approved behavior:** None recorded; this remains a candidate or non-requirement.
**Open decisions:** Decide whether to add the queue and define visibility, retention, and action ownership.

---

<a id="cap-native-mobile"></a>

### CAP-NATIVE-MOBILE — Native mobile application

**Category:** Future candidate · **Inherited V2 decision:** candidate · **Inherited V2 release scope:** none · **Legacy catalog delivery record:** not-started

**Purpose:** Explore a separately installed native application for production operations.

**Strongest version:** NONE — No native client is verifiable in the selected product snapshots. Historical mobile references do not establish current native feature parity.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Not verified** | Historical mobile work is described in V1 memory, but no surviving editable native application source is present at the selected V1 commit. | No implementation path found at this revision. | No test path linked at this revision. | [web-mobile-parity.md](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/.agents/memory/web-mobile-parity.md) | source |
| V2 · **Not verified** | The V2 repository contains legacy mobile files, but a V2-specific native client parity surface is not established. | No implementation path found at this revision. | No test path linked at this revision. | [NEXT-PHASE-HANDOFF.md](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/research/NEXT-PHASE-HANDOFF.md) | source |
| V3 · **Missing** | V3 is a web/PWA product with no native mobile app in the audited source tree. | No implementation path found at this revision. | No test path linked at this revision. | [replit.md](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/replit.md) | source |

**Approved behavior:** None recorded; this remains a candidate or non-requirement.
**Open decisions:** Whether there is a user need and whether native mobile belongs in a later release.

---

<a id="cap-notification-preferences"></a>

### CAP-NOTIFICATION-PREFERENCES — Proactive notification preferences

**Category:** Future candidate · **Inherited V2 decision:** candidate · **Inherited V2 release scope:** none · **Legacy catalog delivery record:** not-started

**Purpose:** Explore user-controlled preferences for optional proactive browser notifications.

**Strongest version:** V1 — V1 is the only snapshot with a tested user preference lifecycle; V2/V3 have no equivalent in their dedicated product code.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Present** | V1 has per-user optional notification preferences and guarded alert workflows. | [notificationPrefs.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/notificationPrefs.ts), [useNotifications.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/hooks/useNotifications.ts) | [useNotifications.notificationCapability.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/hooks/__tests__/useNotifications.notificationCapability.test.ts), [useNotifications.test.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/useNotifications.test.tsx) | No related source linked. | source, unit |
| V2 · **Missing** | No V2-specific notification preference or alert workflow was found in the audited namespace. | No implementation path found at this revision. | No test path linked at this revision. | [NEXT-PHASE-HANDOFF.md](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/research/NEXT-PHASE-HANDOFF.md) | source |
| V3 · **Missing** | No V3 notification-preference workflow exists in the audited source tree. | No implementation path found at this revision. | No test path linked at this revision. | [feature-matrix.md](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/research/feature-matrix.md) | source |

**Approved behavior:** None recorded; this remains a candidate or non-requirement.
**Open decisions:** Decide which notification types are useful and how permissions, privacy, and delivery are handled.

---

<a id="cap-sandbox-mode"></a>

### CAP-SANDBOX-MODE — Sandbox operating mode

**Category:** Future candidate · **Inherited V2 decision:** candidate · **Inherited V2 release scope:** none · **Legacy catalog delivery record:** not-started

**Purpose:** Explore a separated practice mode that prevents synthetic work from changing live operational records.

**Strongest version:** V1 — V1 is the only audited product with a distinct authenticated, isolation-tested sandbox mode.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Present** | V1 has a scoped sandbox operating mode with isolated data behavior. | [sandbox.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/api-server/src/lib/sandbox.ts), [sandbox.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/api-server/src/routes/sandbox.ts) | [sandboxIsolation.integration.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/api-server/src/routes/sandboxIsolation.integration.test.ts), [sandboxRequireAuth.integration.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/api-server/src/routes/sandboxRequireAuth.integration.test.ts) | No related source linked. | source, integration |
| V2 · **Missing** | No V2-specific isolated practice mode was found in the audited namespace. | No implementation path found at this revision. | No test path linked at this revision. | [NEXT-PHASE-HANDOFF.md](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/research/NEXT-PHASE-HANDOFF.md) | source |
| V3 · **Missing** | V3 has no sandbox/practice mode in the audited source tree. | No implementation path found at this revision. | No test path linked at this revision. | [feature-matrix.md](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/research/feature-matrix.md) | source |

**Approved behavior:** None recorded; this remains a candidate or non-requirement.
**Open decisions:** Decide whether practice mode is needed and define isolation, identity, and data-retention boundaries.

---

<a id="cap-import-capacity"></a>

### CAP-IMPORT-CAPACITY — Typed capacity workbook import

**Category:** Imports · **Inherited V2 decision:** candidate · **Inherited V2 release scope:** none · **Legacy catalog delivery record:** not-started

**Purpose:** Managers review dough yields and shipping capacities without accepting unsupported layouts or formula-derived guesses.

**Strongest version:** V3 — V3 adds explicit formula-source protection while retaining typed units and citations.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Partial** | V1 includes capacities in specialized recipe/shipping imports, not an equivalent strict capacity pipeline. | [recipeGuideImport.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/recipeGuideImport.ts), [shippingImport.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/shippingImport.ts) | [shippingImport.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/shippingImport.test.ts) | No related source linked. | source, unit |
| V2 · **Present** | V2 has a typed capacity workbook parser with explicit unit/layout handling. | [workbook-capacity-import.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/workbook-capacity-import.mjs) | [workbook-capacity-import.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/workbook-capacity-import.test.mjs) | No related source linked. | source, unit |
| V3 · **Present** | V3 retains typed source provenance and rejects formula-backed cached dough yields. | [workbook-capacity-import.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/workbook-capacity-import.mjs) | [workbook-capacity-import.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/workbook-capacity-import.test.mjs) | [v1-profile-to-v3-runs.md](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/agents/memory/v1-profile-to-v3-runs.md) | source, unit |

**Approved behavior:** None recorded; this remains a candidate or non-requirement.

---

<a id="cap-import-cheese"></a>

### CAP-IMPORT-CHEESE — Cheese mix specification import

**Category:** Imports · **Inherited V2 decision:** approved · **Inherited V2 release scope:** current · **Legacy catalog delivery record:** implemented

**Purpose:** Managers review cheese recipe components and explicitly map them to supported applicator slots.

**Strongest version:** V1 — V1 has the richest dedicated cheese importer and recipe-management evidence; V3 is safer at staging, but the current evidence does not show full recipe-editor parity.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Present** | V1 has cheese recipe parsing, alias handling, and linked applicator review. | [cheeseImport.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/cheeseImport.ts), [CheeseImportDialog.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/CheeseImportDialog.tsx) | [cheeseImportBrandAlias.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/cheeseImportBrandAlias.test.ts), [CheeseImportDialog.mergeReimport.test.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/__tests__/CheeseImportDialog.mergeReimport.test.tsx) | No related source linked. | source, unit |
| V2 · **Present** | V2 source-workbook parsing has a supported cheese/mix recipe family with tested mappings. | [source-workbook-import.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/source-workbook-import.mjs) | [source-workbook-import.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/source-workbook-import.test.mjs) | [v1-import-source-matrix.md](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/research/v1-import-source-matrix.md) | source, unit |
| V3 · **Present** | V3 parses supported cheese/mix source families and stages unresolved mappings for review. | [source-workbook-import.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/source-workbook-import.mjs), [combined-setup-review.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/combined-setup-review.mjs) | [source-workbook-import.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/source-workbook-import.test.mjs), [combined-setup-review.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/combined-setup-review.test.mjs) | No related source linked. | source, unit |

**Approved behavior:** Only explicit brand/flavor and applicator assignments are linked. Missing/conflicting slots and formula amounts remain unresolved. Uploaded workbook bytes are not retained.
**Open decisions:** V2 does not create a separate cheese-recipe catalog in this flow.

**Inherited V2 acceptance record (not rerun for this guide):**
- `cheese-slot-explicit`: A candidate cannot be applied without a valid explicit cheese applicator target. — **PASS (source-import-test)**

---

<a id="cap-import-combined-review"></a>

### CAP-IMPORT-COMBINED-REVIEW — Mixed-file and combined setup review

**Category:** Imports · **Inherited V2 decision:** candidate · **Inherited V2 release scope:** none · **Legacy catalog delivery record:** not-started

**Purpose:** Managers see dependencies and conflicts across source families without a second implicit setup writer.

**Strongest version:** V3 — V3 has the clearest canonical combined projection, dependency review, and single-writer boundary.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Present** | V1 has a mixed-file import review queue and source-family review components. | [mixedImportQueue.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/mixedImportQueue.ts), [MixedImportReviewQueue.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/MixedImportReviewQueue.tsx) | [mixedImportQueue.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/mixedImportQueue.test.ts), [MixedImportReviewQueue.test.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/__tests__/MixedImportReviewQueue.test.tsx) | No related source linked. | source, unit |
| V2 · **Partial** | V2 supports source-family import staging, but a canonical cross-import combined review is not verified. | [source-workbook-import.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/source-workbook-import.mjs), [setup-catalog.js](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/web/setup-catalog.js) | [source-workbook-import.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/source-workbook-import.test.mjs) | No related source linked. | source, unit |
| V3 · **Present** | V3 persists combined projections and history over individual staged imports; individual Apply remains the setup writer. | [combined-setup-review.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/combined-setup-review.mjs), [0022-combined-setup-review.sql](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/db/0022-combined-setup-review.sql), [CombinedSetupReview.tsx](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/client/src/components/CombinedSetupReview.tsx) | [combined-setup-review.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/combined-setup-review.test.mjs), [0022-combined-setup-review.test.sql](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/db/0022-combined-setup-review.test.sql), [setup-catalog.browser.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/e2e/setup-catalog.browser.test.mjs) | No related source linked. | source, unit, database, browser |

**Approved behavior:** None recorded; this remains a candidate or non-requirement.

---

<a id="cap-import-csv"></a>

### CAP-IMPORT-CSV — Strict setup CSV import

**Category:** Imports · **Inherited V2 decision:** candidate · **Inherited V2 release scope:** none · **Legacy catalog delivery record:** not-started

**Purpose:** Managers import code-keyed products, recipes, setup families, and opening counts with explicit validation.

**Strongest version:** V3 — V3 combines strict parsers with the current React review/apply/history workflow and dedicated browser coverage.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Not verified** | V1 has workbook importers; a comparable strict code-keyed setup CSV staging workflow is not verified. | No implementation path found at this revision. | No test path linked at this revision. | No related source linked. | None recorded |
| V2 · **Present** | V2 validates bounded product/recipe/setup/opening-count CSV and approved setup-family templates. | [import-csv.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/import-csv.mjs), [setup-catalog-csv.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/setup-catalog-csv.mjs), [setup-catalog.js](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/web/setup-catalog.js) | [import-csv.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/import-csv.test.mjs), [setup-catalog-csv.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/setup-catalog-csv.test.mjs) | No related source linked. | source, unit |
| V3 · **Present** | V3 has strict setup and master-record CSV templates, review history, explicit Apply and guarded Undo. | [import-csv.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/import-csv.mjs), [setup-catalog-csv.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/setup-catalog-csv.mjs), [SetupPage.tsx](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/client/src/pages/SetupPage.tsx) | [import-csv.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/import-csv.test.mjs), [setup-catalog-csv.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/setup-catalog-csv.test.mjs), [setup-catalog.browser.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/e2e/setup-catalog.browser.test.mjs) | No related source linked. | source, unit, browser |

**Approved behavior:** None recorded; this remains a candidate or non-requirement.

---

<a id="cap-import-dough"></a>

### CAP-IMPORT-DOUGH — Dough guide import

**Category:** Imports · **Inherited V2 decision:** approved · **Inherited V2 release scope:** current · **Legacy catalog delivery record:** implemented

**Purpose:** Managers review explicit brand/flavor-to-dough-recipe assignments from supported guide rows.

**Strongest version:** V3 — V3 has the clearest fail-closed formula handling and source citations at the pinned snapshot, while V1 is the broadest historical importer.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Present** | V1 imports dough recipes and connects them to profiles and run calculations. | [recipeGuideImport.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/recipeGuideImport.ts), [profileAutofill.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/profileAutofill.ts) | [recipeGuideImport.commit.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/recipeGuideImport.commit.test.ts), [profileAutofill.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/profileAutofill.test.ts) | No related source linked. | source, unit |
| V2 · **Present** | V2 parses supported dough recipes and capacity workbooks with typed units. | [source-workbook-import.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/source-workbook-import.mjs), [workbook-capacity-import.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/workbook-capacity-import.mjs) | [source-workbook-import.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/source-workbook-import.test.mjs), [workbook-capacity-import.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/workbook-capacity-import.test.mjs) | [v1-import-source-matrix.md](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/research/v1-import-source-matrix.md) | source, unit |
| V3 · **Present** | V3 source and capacity import keep formula-backed yields unresolved and retain source provenance. | [source-workbook-import.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/source-workbook-import.mjs), [workbook-capacity-import.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/workbook-capacity-import.mjs) | [source-workbook-import.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/source-workbook-import.test.mjs), [workbook-capacity-import.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/workbook-capacity-import.test.mjs) | [v1-profile-to-v3-runs.md](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/agents/memory/v1-profile-to-v3-runs.md) | source, unit |

**Approved behavior:** Only explicit supported row assignments are linked. Malformed, formula, duplicate, or ambiguous rows are unresolved or skipped, not guessed. Uploaded source content is not retained.
**Open decisions:** No fuzzy brand/flavor link is made.

**Inherited V2 acceptance record (not rerun for this guide):**
- `dough-guide-explicit`: Only explicit supported brand/flavor mappings are applied and duplicate targets remain unresolved. — **PASS (source-import-test)**

---

<a id="cap-import-history"></a>

### CAP-IMPORT-HISTORY — Import history, reopen, retry and undo

**Category:** Imports · **Inherited V2 decision:** candidate · **Inherited V2 release scope:** none · **Legacy catalog delivery record:** not-started

**Purpose:** Managers recover review state and retry safely without silently reapplying source changes.

**Strongest version:** V3 — V3 provides the broadest explicit setup and schedule history/recovery boundaries in the pinned evidence.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Present** | V1 records import history and review state. | [importHistory.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/importHistory.ts), [ImportHistoryPanel.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/ImportHistoryPanel.tsx) | [importHistory.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/importHistory.test.ts) | No related source linked. | source, unit |
| V2 · **Present** | V2 stages/reopens reviewed setup imports with exact retry and guarded Undo. | [import-csv.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/import-csv.mjs), [0007-approved-setup-catalogs.sql](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/db/0007-approved-setup-catalogs.sql), [setup-catalog.js](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/web/setup-catalog.js) | [import-csv.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/import-csv.test.mjs), [0007-approved-setup-catalogs.test.sql](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/db/0007-approved-setup-catalogs.test.sql) | No related source linked. | source, unit, database |
| V3 · **Present** | V3 persists setup and per-date schedule review history with canonical reopen, request hashes, and guarded Undo. | [SetupPage.tsx](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/client/src/pages/SetupPage.tsx), [0022-combined-setup-review.sql](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/db/0022-combined-setup-review.sql), [0023-schedule-import-history.sql](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/db/0023-schedule-import-history.sql) | [0022-combined-setup-review.test.sql](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/db/0022-combined-setup-review.test.sql), [0023-schedule-import-history.test.sql](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/db/0023-schedule-import-history.test.sql), [setup-catalog.browser.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/e2e/setup-catalog.browser.test.mjs), [schedule.browser.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/e2e/schedule.browser.test.mjs) | No related source linked. | source, database, browser |

**Approved behavior:** None recorded; this remains a candidate or non-requirement.

---

<a id="cap-import-premix"></a>

### CAP-IMPORT-PREMIX — Premix workbook import

**Category:** Imports · **Inherited V2 decision:** approved · **Inherited V2 release scope:** current · **Legacy catalog delivery record:** implemented

**Purpose:** Managers import premix formulas while keeping per-pizza ounces and per-batch pounds distinct.

**Strongest version:** V3 — V3 has the strongest explicit source review and no-silent-apply boundary; V1 retains more broad matching and editing behavior.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Present** | V1 has premix workbook parsing and manager review/merge flows. | [premixImport.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/premixImport.ts), [PremixImportDialog.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/PremixImportDialog.tsx) | [premixImportJunkFileGuard.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/premixImportJunkFileGuard.test.ts), [PremixImportDialog.mergeReimport.test.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/__tests__/PremixImportDialog.mergeReimport.test.tsx) | No related source linked. | source, unit |
| V2 · **Present** | V2's deterministic source importer recognizes supported premix sources and preserves their unit semantics. | [source-workbook-import.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/source-workbook-import.mjs) | [source-workbook-import.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/source-workbook-import.test.mjs) | [v1-import-source-matrix.md](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/research/v1-import-source-matrix.md) | source, unit |
| V3 · **Present** | V3 stages supported premix/mix source data for review without auto-writing setup. | [source-workbook-import.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/source-workbook-import.mjs), [combined-setup-review.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/combined-setup-review.mjs) | [source-workbook-import.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/source-workbook-import.test.mjs), [combined-setup-review.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/combined-setup-review.test.mjs), [setup-catalog.browser.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/e2e/setup-catalog.browser.test.mjs) | No related source linked. | source, unit, browser |

**Approved behavior:** Source quantity bases remain distinct and blank amounts remain unknown. Formula quantities and duplicate or ambiguous targets require review. Uploaded workbook bytes are not retained.
**Open decisions:** Brand, flavor, enabled, and prep values are not inferred from workbook omissions.

**Inherited V2 acceptance record (not rerun for this guide):**
- `premix-units`: Per-pizza ounces and per-batch pounds persist independently; unknown amounts are not converted or guessed. — **PASS (source-import-test)**

---

<a id="cap-import-sauce"></a>

### CAP-IMPORT-SAUCE — Sauce guide import

**Category:** Imports · **Inherited V2 decision:** approved · **Inherited V2 release scope:** current · **Legacy catalog delivery record:** implemented

**Purpose:** Managers review explicit sauce recipe assignments and amounts for named product varieties.

**Strongest version:** V3 — V3's explicit source and identity review gives the strongest safety boundary; V1 has broader learned matching and editing functionality.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Present** | V1 imports sauce/frontline recipes and links them to product setup. | [recipeGuideImport.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/recipeGuideImport.ts), [profileAutofill.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/profileAutofill.ts) | [recipeGuideImport.commit.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/recipeGuideImport.commit.test.ts), [profileAutofill.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/profileAutofill.test.ts) | No related source linked. | source, unit |
| V2 · **Present** | V2 source-workbook parsing includes supported sauce guide rows and mappings. | [source-workbook-import.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/source-workbook-import.mjs) | [source-workbook-import.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/source-workbook-import.test.mjs) | [v1-import-source-matrix.md](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/research/v1-import-source-matrix.md) | source, unit |
| V3 · **Present** | V3 stages deterministic sauce recipe data with source-cell provenance and reviewable product links. | [source-workbook-import.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/source-workbook-import.mjs), [combined-setup-review.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/combined-setup-review.mjs) | [source-workbook-import.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/source-workbook-import.test.mjs), [combined-setup-review.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/combined-setup-review.test.mjs) | No related source linked. | source, unit |

**Approved behavior:** Only supported sentence or row layouts and explicit amounts are applied. Ambiguous flavor splits, missing amounts, and unsupported DOCX layouts remain unresolved. Uploaded source content is not retained.
**Open decisions:** Unknown sauce identities are not guessed or linked fuzzily.

**Inherited V2 acceptance record (not rerun for this guide):**
- `sauce-guide-explicit`: Only explicit positive amounts and unambiguous brand/flavor assignments are applied. — **PASS (source-import-test)**

---

<a id="cap-import-shipping"></a>

### CAP-IMPORT-SHIPPING — Shipping guide import

**Category:** Imports · **Inherited V2 decision:** approved · **Inherited V2 release scope:** current · **Legacy catalog delivery record:** implemented

**Purpose:** Managers review supported shipping-guide packaging values without fuzzy product identity or guessed fields.

**Strongest version:** V3 — V3 has the clearest fail-closed typed import and source provenance under the approved deterministic design; V1 offers richer manager editing.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Present** | V1 has a dedicated shipping guide importer and tests. | [shippingImport.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/shippingImport.ts), [ShippingImportDialog.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/ShippingImportDialog.tsx) | [shippingImport.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/shippingImport.test.ts) | No related source linked. | source, unit |
| V2 · **Present** | V2's typed capacity importer handles supported shipping values with explicit unknowns. | [workbook-capacity-import.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/workbook-capacity-import.mjs) | [workbook-capacity-import.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/workbook-capacity-import.test.mjs) | [v1-import-source-matrix.md](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/research/v1-import-source-matrix.md) | source, unit |
| V3 · **Present** | V3 capacity/workbook import is deterministic and carries source provenance into staged review. | [workbook-capacity-import.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/workbook-capacity-import.mjs), [source-workbook-import.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/source-workbook-import.mjs) | [workbook-capacity-import.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/workbook-capacity-import.test.mjs), [source-workbook-import.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/source-workbook-import.test.mjs) | No related source linked. | source, unit |

**Approved behavior:** Supported packaging values retain source meaning. Unknown values, formulas, and unsupported columns remain unresolved. The existing capacity importer remains separate.
**Open decisions:** Unrecognized packaging codes require explicit correction.

**Inherited V2 acceptance record (not rerun for this guide):**
- `shipping-unknown`: Unsupported shipping values remain unresolved and are not silently mapped. — **PASS (source-import-test)**

---

<a id="cap-import-spec"></a>

### CAP-IMPORT-SPEC — Specification workbook import

**Category:** Imports · **Inherited V2 decision:** approved · **Inherited V2 release scope:** current · **Legacy catalog delivery record:** implemented

**Purpose:** Managers review supported product specification tables and correct unresolved recipe or setup mappings.

**Strongest version:** V3 — V3 is safer for the approved no-AI V3 target: deterministic, source-cited, hash/version guarded, and nonmutating until Apply; V1 remains broader in historical workbook/matching coverage.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Present** | V1's spec importer has broad workbook support, AI parsing, matching, and review surfaces. | [parseSpecSheet.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/parseSpecSheet.ts), [specImport.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/specImport.ts), [SpecImportDialog.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/SpecImportDialog.tsx) | [parseSpecSheet.cancellation.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/parseSpecSheet.cancellation.test.ts), [specImport.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/specImport.test.ts) | No related source linked. | source, unit |
| V2 · **Present** | V2-specific source-workbook import parses supported families into reviewable staged records. | [source-workbook-import.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/source-workbook-import.mjs) | [source-workbook-import.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/source-workbook-import.test.mjs) | [v1-import-source-matrix.md](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/research/v1-import-source-matrix.md) | source, unit |
| V3 · **Present** | V3 uses deterministic parsing, source-cell citations, stable identities, and staged explicit Apply. | [source-workbook-import.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/source-workbook-import.mjs), [SourceWorkbookImport.tsx](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/client/src/components/SourceWorkbookImport.tsx), [combined-setup-review.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/combined-setup-review.mjs) | [source-workbook-import.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/source-workbook-import.test.mjs), [combined-setup-review.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/combined-setup-review.test.mjs), [setup-catalog.browser.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/e2e/setup-catalog.browser.test.mjs) | No related source linked. | source, unit, browser |

**Approved behavior:** Only the documented Brand/Flavor table layout is applied. Unsupported populated columns, formulas, and ambiguous links remain unresolved. Uploaded workbook bytes are not retained.
**Open decisions:** Broader AI layouts, photographs, and OCR require separate approval.

**Inherited V2 acceptance record (not rerun for this guide):**
- `spec-import-layout`: The supported table maps its explicitly named fields, while unsupported fields remain review-only. — **PASS (source-import-test)**

---

<a id="cap-schedule-import"></a>

### CAP-SCHEDULE-IMPORT — Reviewed schedule workbook import

**Category:** Imports · **Inherited V2 decision:** approved · **Inherited V2 release scope:** current · **Legacy catalog delivery record:** in-progress

**Purpose:** Managers review schedule workbook days and rows before applying each planned day.

**Strongest version:** V3 — V3 has the clearest reviewed, per-date staged workflow with source-hash/history and guarded Undo; the SQL regression explicitly separates schedule rows from live runs.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Present** | V1 supports schedule import review and scheduled-day persistence. | [importScheduleReview.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/importScheduleReview.ts), [scheduledDays.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/scheduledDays.ts) | [scheduledDays.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/scheduledDays.test.ts), [importProfileReview.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/importProfileReview.test.ts) | No related source linked. | source, unit |
| V2 · **Present** | V2 has a dedicated deterministic schedule workbook parser and API. | [schedule-workbook-import.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/schedule-workbook-import.mjs), [schedule-api.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/schedule-api.mjs) | [schedule-workbook-import.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/schedule-workbook-import.test.mjs), [schedule-api.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/schedule-api.test.mjs) | No related source linked. | source, unit |
| V3 · **Present** | V3 stages schedule files with source hashes and per-date Apply/guarded Undo; it does not create live runs. | [schedule-workbook-import.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/schedule-workbook-import.mjs), [ScheduleImport.tsx](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/client/src/components/ScheduleImport.tsx), [0023-schedule-import-history.sql](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/db/0023-schedule-import-history.sql) | [schedule-workbook-import.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/schedule-workbook-import.test.mjs), [0023-schedule-import-history.test.sql](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/db/0023-schedule-import-history.test.sql), [schedule.browser.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/e2e/schedule.browser.test.mjs) | No related source linked. | source, unit, database, browser |

**Approved behavior:** Import never starts a live run. Ambiguous or skipped rows and per-day outcomes are visible. A lost reply does not duplicate or delete planned runs.

**Inherited V2 acceptance record (not rerun for this guide):**
- `schedule-import-never-starts`: Applying an imported schedule changes only planned data. — **PASS (schedule-import-test)**
- `schedule-import-retry`: Per-day retry after an uncertain response preserves one canonical plan. — **no result recorded**

---

<a id="cap-finished-goods"></a>

### CAP-FINISHED-GOODS — Finished-case corrections

**Category:** Inventory · **Inherited V2 decision:** approved · **Inherited V2 release scope:** current · **Legacy catalog delivery record:** in-progress

**Purpose:** Authorized staff record reviewed changes to finished-case quantities with attributed history.

**Strongest version:** V1 — V1 presents the most direct floor/warehouse handling of finished-case quantities; none of the audited snapshots proves a complete, separate correction ledger.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Partial** | V1 tracks finished cases across live run and warehouse views; a separate attributed correction ledger is not verified here. | [InventoryTab.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/InventoryTab.tsx), [inventoryShared.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/inventoryShared.ts) | [inventoryFinalizationCoverage.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/inventoryFinalizationCoverage.test.ts) | No related source linked. | source, unit |
| V2 · **Missing** | No V2-specific finished-case correction workflow was found in the audited namespace. | No implementation path found at this revision. | No test path linked at this revision. | [NEXT-PHASE-HANDOFF.md](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/research/NEXT-PHASE-HANDOFF.md) | source |
| V3 · **Partial** | V3 records run outcomes and warehouse movements, but a dedicated finished-case correction history is not evidenced here. | [run-outcome-service.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/run-outcome-service.mjs), [WarehouseOperationsPanel.tsx](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/client/src/components/WarehouseOperationsPanel.tsx) | [run-outcome-service.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/run-outcome-service.test.mjs), [inventory.browser.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/e2e/inventory.browser.test.mjs) | No related source linked. | source, unit, browser |

**Approved behavior:** Corrections are attributable and do not silently rewrite prior movements.
**Open decisions:** Correction/return semantics require the specific accepted task decision before implementing new cases.

**Inherited V2 acceptance record (not rerun for this guide):**
- `finished-correction-audit`: A correction records actor, reason, time, and a new ledger outcome. — **no result recorded**

---

<a id="cap-freezer-cycle-counts"></a>

### CAP-FREEZER-CYCLE-COUNTS — Freezer pulls and cycle counts

**Category:** Inventory · **Inherited V2 decision:** approved · **Inherited V2 release scope:** current · **Legacy catalog delivery record:** in-progress

**Purpose:** Managers define count/pull needs and staff can identify due inventory actions with recorded outcomes.

**Strongest version:** V1 — V1 has the clearest combined manager configuration and domain test coverage; V3 has meaningful schema and surplus support but remains partial here.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Present** | V1 has freezer-pull and cycle-count managers with focused domain tests. | [freezerPull.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/freezerPull.ts), [cycleCount.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/cycleCount.ts), [FreezerPullItemsManager.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/FreezerPullItemsManager.tsx), [CycleCountManager.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/CycleCountManager.tsx) | [freezerPull.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/freezerPull.test.ts), [cycleCount.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/cycleCount.test.ts) | No related source linked. | source, unit |
| V2 · **Partial** | V2 includes partial cycle-count review/apply, stale revision fencing, and ledger reconciliation, but a full freezer-pull manager parity journey is not established. | [inventory-api.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/inventory-api.mjs), [inventory.js](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/web/inventory.js), [0008-inventory-parity.sql](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/db/0008-inventory-parity.sql) | [inventory-api.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/inventory-api.test.mjs), [0008-inventory-parity.test.sql](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/db/0008-inventory-parity.test.sql) | [NEXT-PHASE-HANDOFF.md](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/research/NEXT-PHASE-HANDOFF.md) | source, unit |
| V3 · **Partial** | V3 has cycle-count/freezer migrations and freezer-surplus UI; full cycle-count workflow parity is not established by this evidence set. | [0011-cycle-counts-freezer-pull.sql](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/db/0011-cycle-counts-freezer-pull.sql), [0012-freezer-surplus.sql](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/db/0012-freezer-surplus.sql), [FreezerSurplusPanel.tsx](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/client/src/components/FreezerSurplusPanel.tsx) | [0011-cycle-counts-freezer-pull.test.sql](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/db/0011-cycle-counts-freezer-pull.test.sql), [0012-freezer-surplus.test.sql](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/db/0012-freezer-surplus.test.sql), [inventory.browser.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/e2e/inventory.browser.test.mjs) | No related source linked. | source, database, browser |

**Approved behavior:** Due status must be traceable to saved configuration and operational dates. Count discrepancies are recorded, not silently adjusted.
**Open decisions:** Any new timing, waste, or return policy remains owner-controlled.

**Inherited V2 acceptance record (not rerun for this guide):**
- `freezer-pull-due`: A configured pull becomes visible when due and does not duplicate after refresh. — **no result recorded**
- `cycle-count-ledger`: A reviewed cycle count creates a traceable stock movement. — **no result recorded**

---

<a id="cap-inventory-ledger"></a>

### CAP-INVENTORY-LEDGER — Warehouse inventory and opening counts

**Category:** Inventory · **Inherited V2 decision:** approved · **Inherited V2 release scope:** current · **Legacy catalog delivery record:** implemented

**Purpose:** Managers track facility inventory across warehouses through reviewed opening counts and an auditable movement ledger.

**Strongest version:** V3 — V3's snapshot joins the ledger to current warehouse operations and opening-count UI with DB and browser evidence.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Present** | V1 provides warehouse inventory and manager-entered counts through shared inventory workflows. | [inventoryShared.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/inventoryShared.ts), [InventoryTab.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/InventoryTab.tsx), [WarehouseTabContent.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/WarehouseTabContent.tsx) | [inventoryFinalizationCoverage.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/inventoryFinalizationCoverage.test.ts), [inventoryShared.transferWarnings.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/inventoryShared.transferWarnings.test.ts) | No related source linked. | source, unit |
| V2 · **Present** | V2 has a server inventory ledger, opening/import records, and authenticated inventory APIs. | [inventory-api.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/inventory-api.mjs), [0004-import-inventory.sql](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/db/0004-import-inventory.sql), [0008-inventory-parity.sql](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/db/0008-inventory-parity.sql) | [inventory-api.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/inventory-api.test.mjs), [0004-import-inventory.test.sql](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/db/0004-import-inventory.test.sql), [0008-inventory-parity.test.sql](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/db/0008-inventory-parity.test.sql) | No related source linked. | source, unit, database |
| V3 · **Present** | V3 has facility inventory APIs, opening counts, movement history, warehouse operations, and browser coverage. | [inventory-api.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/server/inventory-api.mjs), [InventoryPage.tsx](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/client/src/pages/InventoryPage.tsx), [OpeningCountPanel.tsx](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/client/src/components/OpeningCountPanel.tsx), [0013-warehouse-operations.sql](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/db/0013-warehouse-operations.sql) | [inventory-api.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/server/inventory-api.test.mjs), [0013-warehouse-operations.test.sql](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/db/0013-warehouse-operations.test.sql), [inventory.browser.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/e2e/inventory.browser.test.mjs) | No related source linked. | source, unit, database, browser |

**Approved behavior:** V2 stock starts from a reviewed physical count. Stock changes are represented by server-owned movements and do not create negative balances.
**Open decisions:** Actual cutover count and any new waste/return policy need separate owner approval.

**Inherited V2 acceptance record (not rerun for this guide):**
- `inventory-ledger-balance`: Accepted stock movements and on-hand balances reconcile atomically. — **PASS (inventory-test)**
- `inventory-opening-count`: Movement is gated until each warehouse has an applied opening count. — **PASS (handoff)**

---

<a id="cap-prep-mix-stock"></a>

### CAP-PREP-MIX-STOCK — Preparation and premix inventory

**Category:** Inventory · **Inherited V2 decision:** approved · **Inherited V2 release scope:** current · **Legacy catalog delivery record:** in-progress

**Purpose:** Staff prepare mixes and distinguish prepared stock from raw ingredients and production demand.

**Strongest version:** V3 — V3 has the clearest current end-to-end make-day plan, UI, service, and browser coverage; confirm whether its scope matches the full prepared-stock workflow before treating it as full parity.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Present** | V1 distinguishes premix formulas, prepared amounts, and production mix demand. | [mixes.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/mixes.ts), [mixReconcile.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/mixReconcile.ts), [MixesManager.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/MixesManager.tsx) | [mixes.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/mixes.test.ts), [mixesGrouping.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/mixesGrouping.test.ts) | No related source linked. | source, unit |
| V2 · **Present** | V2 has a separate operational make-day mix plan and API. | [mix-plan.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/mix-plan.mjs), [mix-plan-api.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/mix-plan-api.mjs), [0010-operational-mix-plan.sql](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/db/0010-operational-mix-plan.sql) | [mix-plan.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/mix-plan.test.mjs), [mix-plan-api.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/mix-plan-api.test.mjs), [0010-operational-mix-plan.test.sql](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/db/0010-operational-mix-plan.test.sql) | No related source linked. | source, unit, database |
| V3 · **Present** | V3 has a dedicated mix-plan page and server plan service with browser tests. | [MixPlanPage.tsx](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/client/src/pages/MixPlanPage.tsx), [mix-planning.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/mix-planning.mjs), [mix-api.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/server/mix-api.mjs) | [mix-planning.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/mix-planning.test.mjs), [mix-api.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/server/mix-api.test.mjs), [mix-plan.browser.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/e2e/mix-plan.browser.test.mjs) | No related source linked. | source, unit, browser |

**Approved behavior:** Prepared and raw inventory remain distinct. Unknown quantities and units remain visible rather than inferred.
**Open decisions:** Any waste, spoilage, or return rule needs explicit approval.

**Inherited V2 acceptance record (not rerun for this guide):**
- `prep-stock-distinct`: Preparation movements preserve separate raw and prepared stock balances. — **no result recorded**
- `prep-repeat-safe`: A repeated preparation command does not duplicate stock changes. — **no result recorded**

---

<a id="cap-run-consumption"></a>

### CAP-RUN-CONSUMPTION — Run consumption and inventory receipt

**Category:** Inventory · **Inherited V2 decision:** approved · **Inherited V2 release scope:** current · **Legacy catalog delivery record:** implemented

**Purpose:** Completing a run records actual material use against the selected warehouse and preserves a receipt.

**Strongest version:** TIE — V2 and V3 both have explicit run-inventory linkage and database regression evidence. V3 actual-output capture is useful but is a separate feature, not proof that consumption is better.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Present** | V1 run finalization connects completed work to inventory consumption and receipts. | [inventoryShared.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/inventoryShared.ts), [useRunLifecycleManager.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/hooks/useRunLifecycleManager.ts) | [inventoryFinalizationCoverage.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/inventoryFinalizationCoverage.test.ts) | No related source linked. | source, unit |
| V2 · **Present** | V2 records run-linked consumption and receipt through inventory finalization. | [inventory-api.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/inventory-api.mjs), [0006-run-inventory-linkage.sql](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/db/0006-run-inventory-linkage.sql) | [inventory-api.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/inventory-api.test.mjs), [0006-run-inventory-linkage.test.sql](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/db/0006-run-inventory-linkage.test.sql) | No related source linked. | source, unit, database |
| V3 · **Present** | V3 has run-inventory linkage and completion receipt persistence; actual-output/waste capture is a separate outcome command and is not a substitute for verifying consumption. | [run-outcome-service.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/run-outcome-service.mjs), [0030-run-outcome-command.sql](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/db/0030-run-outcome-command.sql), [run-api.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/server/run-api.mjs), [0006-run-inventory-linkage.sql](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/db/0006-run-inventory-linkage.sql) | [run-outcome-service.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/run-outcome-service.test.mjs), [0030-run-outcome-command.test.sql](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/db/0030-run-outcome-command.test.sql), [inventory.browser.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/e2e/inventory.browser.test.mjs), [0006-run-inventory-linkage.test.sql](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/db/0006-run-inventory-linkage.test.sql) | No related source linked. | source, unit, database, browser |

**Approved behavior:** Run completion and stock movements commit atomically. Shortages are recorded without negative on-hand stock or blocking completion.

**Inherited V2 acceptance record (not rerun for this guide):**
- `consumption-atomic`: Accepted run completion and inventory movements commit together. — **PASS (inventory-test)**
- `consumption-retry`: Retrying completion does not deduct stock twice. — **PASS (handoff)**

---

<a id="cap-substitutions"></a>

### CAP-SUBSTITUTIONS — Run substitutions

**Category:** Inventory · **Inherited V2 decision:** approved · **Inherited V2 release scope:** current · **Legacy catalog delivery record:** in-progress

**Purpose:** Authorized staff record a run-specific substitution and inventory use follows the substituted ingredient identity.

**Strongest version:** V2 — V2 has the strongest documented exact-quantity QC approval and atomic inventory adjustment boundary, including protection against a second replacement deduction at completion.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Present** | V1 records run substitutions and routes inventory use through the selected replacement. | [substitutionState.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/substitutionState.ts), [inventoryShared.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/inventoryShared.ts), [SubstitutionsManager.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/SubstitutionsManager.tsx) | [substitutionConsumption.e2e.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/substitutionConsumption.e2e.test.ts), [inventoryShared.incidentReporting.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/inventoryShared.incidentReporting.test.ts) | No related source linked. | source, unit |
| V2 · **Present** | V2 supports QC-approved exact replacement quantities, atomic stock adjustments, immutable receipts, and avoids replacement double deduction at completion. | [qc-api.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/qc-api.mjs), [0010-qc-substitutions.sql](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/db/0010-qc-substitutions.sql) | [qc-api.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/qc-api.test.mjs), [0010-qc-substitutions.test.sql](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/db/0010-qc-substitutions.test.sql) | No related source linked. | source, unit, database |
| V3 · **Present** | V3 has a substitution manager and run-operations service with command tests. | [SubstitutionManager.tsx](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/client/src/components/SubstitutionManager.tsx), [run-operations-service.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/run-operations-service.mjs), [0017-run-operations.sql](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/db/0017-run-operations.sql) | [run-operations-service.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/run-operations-service.test.mjs), [0017-run-operations.test.sql](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/db/0017-run-operations.test.sql) | No related source linked. | source, unit, database |

**Approved behavior:** Substitutions remain attached to the run and affect inventory consumption. A substitution does not imply allergen clearance or product safety.
**Open decisions:** Any safety or allergen interpretation remains subject to separate qualified policy approval.

**Inherited V2 acceptance record (not rerun for this guide):**
- `substitution-consumption`: Run receipt consumes the selected substituted inventory identity. — **no result recorded**
- `substitution-visible`: Run and affected station show accessible substitution status. — **no result recorded**

---

<a id="cap-warehouse-export"></a>

### CAP-WAREHOUSE-EXPORT — Export warehouse records

**Category:** Inventory · **Inherited V2 decision:** approved · **Inherited V2 release scope:** current · **Legacy catalog delivery record:** not-started

**Purpose:** Authorized managers export warehouse records in a portable, reviewable format.

**Strongest version:** V2 — V2 is the only audited snapshot with a dedicated warehouse inventory export implementation and tests.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Not verified** | No dedicated warehouse-ledger export was identified in the audited V1 source set. | No implementation path found at this revision. | No test path linked at this revision. | No related source linked. | None recorded |
| V2 · **Present** | V2 has a tested inventory export module for portable warehouse records. | [inventory-export.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/web/inventory-export.mjs) | [inventory-export.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/web/inventory-export.test.mjs) | No related source linked. | source, unit |
| V3 · **Missing** | No dedicated warehouse export workflow was found in the audited V3 source tree. | No implementation path found at this revision. | No test path linked at this revision. | [feature-matrix.md](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/research/feature-matrix.md) | source |

**Approved behavior:** Export includes only approved warehouse records and preserves source/coverage limitations. Export does not imply V1 production records are available.
**Open decisions:** Any additional export fields or retention behavior require explicit review.

**Inherited V2 acceptance record (not rerun for this guide):**
- `warehouse-export-scope`: A manager can export the approved warehouse records and review the output for scope and completeness. — **no result recorded**

---

<a id="cap-manager-operations"></a>

### CAP-MANAGER-OPERATIONS — Manager action queue and operational history

**Category:** Management · **Inherited V2 decision:** approved · **Inherited V2 release scope:** current · **Legacy catalog delivery record:** not-started

**Purpose:** Managers review bounded action queues, data-health findings, incidents, and attributed follow-up actions.

**Strongest version:** V1 — V1 has the broadest single manager operations surface; V2/V3 add stronger server health pieces but not equivalent action aggregation.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Present** | V1 includes manager data-health, incident, QC, report, and follow-up surfaces. | [DataHealthWorkspace.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/DataHealthWorkspace.tsx), [IncidentsTab.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/IncidentsTab.tsx), [OperationalReportPanel.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/OperationalReportPanel.tsx) | [DataHealthWorkspace.syncHealth.test.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/DataHealthWorkspace.syncHealth.test.tsx), [IncidentsTab.test.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/IncidentsTab.test.tsx) | No related source linked. | source, unit |
| V2 · **Partial** | V2 has a real manager workspace: paused-run follow-ups, bounded run/event history, source coverage, and attributed status changes; generic incident/claim and repair categories are not ported. | [manager-operations.js](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/web/manager-operations.js), [manager-operations-api.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/manager-operations-api.mjs) | [manager-operations-api.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/manager-operations-api.test.mjs) | [HANDOFF.md](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/HANDOFF.md) | source, unit |
| V3 · **Partial** | V3 exposes staff, QC, inventory, and worker health surfaces but no unified manager action queue. | [StaffPage.tsx](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/client/src/pages/StaffPage.tsx), [QcPage.tsx](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/client/src/pages/QcPage.tsx), [worker-health.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/server/worker-health.mjs) | [worker-main.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/server/worker-main.test.mjs), [qc.browser.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/e2e/qc.browser.test.mjs) | [feature-matrix.md](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/research/feature-matrix.md) | source, unit, browser |

**Approved behavior:** Incomplete evidence is labeled explicitly. Domain-specific inventory, import, schedule, and QC actions remain in their owning workflows. Manager actions are authorized and attributed.
**Open decisions:** Retention period and external notification delivery remain owner-controlled.

**Inherited V2 acceptance record (not rerun for this guide):**
- `manager-role`: Only authorized managers can review or change manager action state. — **no result recorded**
- `manager-coverage`: Reports show their date/source coverage and incomplete evidence. — **no result recorded**

---

<a id="cap-operational-diagnostics"></a>

### CAP-OPERATIONAL-DIAGNOSTICS — Manager operational diagnostics

**Category:** Management · **Inherited V2 decision:** approved · **Inherited V2 release scope:** current · **Legacy catalog delivery record:** not-started

**Purpose:** Managers inspect bounded system and workflow health without seeing credentials or raw operational payloads.

**Strongest version:** V2 — V2 pairs manager-facing diagnostics with server health; V1 is richer in local sync diagnostics, while V3 lacks the manager console.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Present** | V1 has sync, data-health, and performance diagnostics for managers. | [syncDiagnostics.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/syncDiagnostics.ts), [DataHealthWorkspace.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/DataHealthWorkspace.tsx) | [syncDiagnostics.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/syncDiagnostics.test.ts), [DataHealthWorkspace.syncHealth.test.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/DataHealthWorkspace.syncHealth.test.tsx) | No related source linked. | source, unit |
| V2 · **Present** | V2 exposes manager diagnostics and worker health with bounded server tests. | [manager-diagnostics-api.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/manager-diagnostics-api.mjs), [worker-health.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/worker-health.mjs) | [manager-diagnostics-api.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/manager-diagnostics-api.test.mjs), [worker-main.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/worker-main.test.mjs) | No related source linked. | source, unit |
| V3 · **Partial** | V3 has process/worker health but no full manager diagnostics console in the current UI. | [worker-health.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/server/worker-health.mjs), [worker-main.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/server/worker-main.mjs) | [worker-main.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/server/worker-main.test.mjs) | [feature-matrix.md](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/research/feature-matrix.md) | source, unit |

**Approved behavior:** Diagnostics use bounded, privacy-safe evidence. A warning is not represented as proof of data corruption.

**Inherited V2 acceptance record (not rerun for this guide):**
- `diagnostics-privacy`: Manager diagnostics show bounded status and never expose secrets or request/recipe payloads. — **no result recorded**

---

<a id="cap-run-history-reporting"></a>

### CAP-RUN-HISTORY-REPORTING — Run history and operational reports

**Category:** Management · **Inherited V2 decision:** approved · **Inherited V2 release scope:** current · **Legacy catalog delivery record:** not-started

**Purpose:** Managers review completed-run summaries, event history, shift handoffs, and bounded operational trends.

**Strongest version:** V1 — V1 has the clearest manager-facing completed history and operational reports; V2/V3 have useful run state and outcomes but not equivalent reporting.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Present** | V1 has completed-run history, QC history, and operational reports. | [completedHistorySync.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/completedHistorySync.ts), [QualityHistoryTab.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/QualityHistoryTab.tsx), [OperationalReportPanel.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/OperationalReportPanel.tsx) | [completedHistorySync.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/completedHistorySync.test.ts), [OperationalReportPanel.test.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/OperationalReportPanel.test.tsx) | No related source linked. | source, unit |
| V2 · **Present** | V2 has bounded run/event history, pause trends, descriptive summaries, and privacy-limited CSV exports; archived handoffs and V1 history are excluded. | [manager-operations.js](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/web/manager-operations.js), [manager-operations-api.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/manager-operations-api.mjs) | [manager-operations-api.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/manager-operations-api.test.mjs) | [HANDOFF.md](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/HANDOFF.md) | source, unit |
| V3 · **Partial** | V3 records run outcomes and detail, but a dedicated operational report/history suite is not present in the audited UI. | [run-outcome-service.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/run-outcome-service.mjs), [RunDetail.tsx](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/client/src/components/RunDetail.tsx), [run-api.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/server/run-api.mjs) | [run-outcome-service.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/run-outcome-service.test.mjs), [run-api.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/server/run-api.test.mjs) | [feature-matrix.md](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/research/feature-matrix.md) | source, unit |

**Approved behavior:** History is based on canonical V2 records with visible date/source coverage. V1 production history is not imported.
**Open decisions:** Retention and external notification delivery remain owner-controlled.

**Inherited V2 acceptance record (not rerun for this guide):**
- `history-source-coverage`: A manager can inspect V2 run history with explicit date range and incomplete-source notices. — **no result recorded**
- `history-no-v1-data`: The V2 history view does not imply that V1 production records were recovered. — **no result recorded**

---

<a id="cap-deployment-boundary"></a>

### CAP-DEPLOYMENT-BOUNDARY — Isolated V2 deployment and worker

**Category:** Operations · **Inherited V2 decision:** approved · **Inherited V2 release scope:** current · **Legacy catalog delivery record:** blocked

**Purpose:** V2 API and background worker run within an isolated, reviewed deployment and database boundary.

**Strongest version:** NONE — A repository snapshot cannot prove the deployed isolation, production database grants, or worker health for either successor.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Not verified** | The selected V1 source snapshot is not a comparable deployment-isolation boundary. | No implementation path found at this revision. | No test path linked at this revision. | No related source linked. | None recorded |
| V2 · **Partial** | V2 has a separate API/worker architecture; published production isolation is not established by this source snapshot. | [main.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/main.mjs), [worker-main.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/worker-main.mjs) | [main.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/main.test.mjs), [worker-main.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/worker-main.test.mjs) | [HANDOFF.md](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/HANDOFF.md), [gaps.md](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/research/gaps.md) | source, unit |
| V3 · **Partial** | V3 documents separate preview and production database concerns and runs API plus worker processes. | [replit.md](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/replit.md), [main.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/server/main.mjs), [worker-main.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/server/worker-main.mjs) | [main.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/server/main.test.mjs), [worker-main.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/server/worker-main.test.mjs) | No related source linked. | source, unit |

**Approved behavior:** V2 must not connect to V1 production. API and worker are separately supervised and use least-privilege access. No publish occurs until database objects and runtime access are reviewed.
**Open decisions:** Separate project/database provisioning and production privilege review remain outstanding.

**Inherited V2 acceptance record (not rerun for this guide):**
- `deploy-isolation`: V2 runtime uses only its authorized isolated database and identity boundary. — **no result recorded**
- `deploy-worker`: API/worker health, restart behavior, and aggregate connection budget are verified before release. — **BLOCKED (handoff)**

---

<a id="cap-mix-plan"></a>

### CAP-MIX-PLAN — Operational make-day mix plan

**Category:** Planning · **Inherited V2 decision:** approved · **Inherited V2 release scope:** current · **Legacy catalog delivery record:** not-started

**Purpose:** Operators see read-only mix preparation needs derived from scheduled and active runs.

**Strongest version:** V3 — V3 has the most complete current UI/service/test path for the operational make-day plan.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Present** | V1 has mix definitions, presets, and make-day planning logic. | [mixPresets.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/mixPresets.ts), [mixes.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/mixes.ts) | [mixes.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/mixes.test.ts), [mixesGrouping.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/mixesGrouping.test.ts) | No related source linked. | source, unit |
| V2 · **Present** | V2 implements an operational make-day mix plan and read APIs. | [mix-plan.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/mix-plan.mjs), [mix-plan-api.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/mix-plan-api.mjs) | [mix-plan.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/mix-plan.test.mjs), [mix-plan-api.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/mix-plan-api.test.mjs) | No related source linked. | source, unit |
| V3 · **Present** | V3 has a dedicated make-day mix plan service, page, and browser tests. | [mix-planning.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/mix-planning.mjs), [MixPlanPage.tsx](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/client/src/pages/MixPlanPage.tsx), [mix-api.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/server/mix-api.mjs) | [mix-planning.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/mix-planning.test.mjs), [mix-plan.browser.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/e2e/mix-plan.browser.test.mjs) | No related source linked. | source, unit, browser |

**Approved behavior:** Planning view is distinct from Mix Recipes master data. Missing amounts and incomplete mixes are warnings, not guessed quantities.
**Open decisions:** Make-day quantity/date semantics must follow documented sources; genuinely ambiguous production meaning is owner-controlled.

**Inherited V2 acceptance record (not rerun for this guide):**
- `mix-plan-current`: Plan reflects canonical planned/active runs and shows each source quantity and unit. — **no result recorded**
- `mix-plan-unknown`: Missing recipe values produce explicit warnings without invented quantities. — **no result recorded**

---

<a id="cap-run-time-planning"></a>

### CAP-RUN-TIME-PLANNING — Run-to-time and live line timing

**Category:** Planning · **Inherited V2 decision:** candidate · **Inherited V2 release scope:** none · **Legacy catalog delivery record:** not-started

**Purpose:** Operators can review time-target aids and line timing without silently changing run progress.

**Strongest version:** V3 — V3 combines the planning aid with explicit server-command timing updates and persistence tests.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Present** | V1 has run-to-time calculations and a floor control. | [runToTime.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/runToTime.ts), [RunToTimeControl.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/live-stations/RunToTimeControl.tsx) | [runToTime.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/runToTime.test.ts), [RunToTimeControl.test.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/live-stations/RunToTimeControl.test.tsx) | No related source linked. | source, unit |
| V2 · **Missing** | No equivalent V2-specific run-to-time workflow was found. | No implementation path found at this revision. | No test path linked at this revision. | [NEXT-PHASE-HANDOFF.md](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/research/NEXT-PHASE-HANDOFF.md) | source |
| V3 · **Present** | V3 has run-to-time service/control and a revision-fenced live line-timing command. | [run-to-time-service.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/run-to-time-service.mjs), [RunToTimeControl.tsx](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/client/src/components/RunToTimeControl.tsx), [0028-run-line-timing-command.sql](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/db/0028-run-line-timing-command.sql) | [run-to-time-service.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/run-to-time-service.test.mjs), [run-to-time.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/run-to-time.test.mjs), [0028-run-line-timing-command.test.sql](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/db/0028-run-line-timing-command.test.sql) | No related source linked. | source, unit, database |

**Approved behavior:** None recorded; this remains a candidate or non-requirement.

---

<a id="cap-schedule-planning"></a>

### CAP-SCHEDULE-PLANNING — Dated schedule and run planning

**Category:** Planning · **Inherited V2 decision:** approved · **Inherited V2 release scope:** current · **Legacy catalog delivery record:** in-progress

**Purpose:** Managers order planned runs and breaks without conflating planned work with live run state.

**Strongest version:** V3 — V3 has explicit schedule/run separation, frozen run creation, and browser coverage; V1 retains more planning aids while V2 is the strongest earlier server model.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Present** | V1 supports dated scheduled runs, ordering, and run planning. | [scheduledDays.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/scheduledDays.ts), [ScheduledRecipeWarningCard.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/ScheduledRecipeWarningCard.tsx) | [scheduledDays.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/scheduledDays.test.ts), [scheduleLiveReconciliation.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/scheduleLiveReconciliation.test.ts) | No related source linked. | source, unit |
| V2 · **Present** | V2 stores date-scoped schedules and uses revision-fenced schedule commands and estimates. | [schedule-planning.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/schedule-planning.mjs), [schedule-api.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/schedule-api.mjs), [schedule.js](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/web/schedule.js) | [schedule-planning.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/schedule-planning.test.mjs), [schedule-api.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/schedule-api.test.mjs) | No related source linked. | source, unit |
| V3 · **Present** | V3 schedules planned work separately from server-created live runs. | [schedule-planning.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/schedule-planning.mjs), [schedule-api.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/server/schedule-api.mjs), [SchedulePage.tsx](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/client/src/pages/SchedulePage.tsx), [CreateRunForm.tsx](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/client/src/components/CreateRunForm.tsx) | [schedule-planning.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/schedule-planning.test.mjs), [schedule-api.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/server/schedule-api.test.mjs), [schedule.browser.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/e2e/schedule.browser.test.mjs) | No related source linked. | source, unit, browser |

**Approved behavior:** Planned runs remain distinct from live lifecycle records. Unknown durations remain unknown rather than receiving invented estimates. Stale and lost-reply writes preserve canonical plans.
**Open decisions:** Ask the owner only if an unsupported time basis or duration changes production meaning.

**Inherited V2 acceptance record (not rerun for this guide):**
- `schedule-live-separation`: Editing a plan does not start, stop, or rewrite a live run. — **PASS (schedule-test)**
- `schedule-convergence`: Authorized edits are revision-checked and converge after reload/reconnect. — **no result recorded**

---

<a id="cap-automatic-tracking"></a>

### CAP-AUTOMATIC-TRACKING — Automatic station progress

**Category:** Production · **Inherited V2 decision:** approved · **Inherited V2 release scope:** current · **Legacy catalog delivery record:** implemented

**Purpose:** Due station counters advance without requiring an open browser, while pause, retry, and worker recovery remain safe.

**Strongest version:** TIE — V2 and V3 both keep due work on a leased server worker with focused retry/recovery tests. V3 adds operational views, but that does not prove better tick correctness than V2.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Present** | V1 auto-tracking includes pause/resume, wake, station timing, and reconciliation guards. | [useAutoTrack.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/hooks/useAutoTrack.ts), [autoTrackClaimSchedule.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/domain/autoTrackClaimSchedule.ts) | [useAutoTrack.pauseResume.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/hooks/__tests__/useAutoTrack.pauseResume.test.ts), [useAutoTrack.screenWake.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/hooks/__tests__/useAutoTrack.screenWake.test.ts), [autoTrackClaimSchedule.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/domain/autoTrackClaimSchedule.test.ts) | No related source linked. | source, unit |
| V2 · **Present** | V2 advances due station counters through a leased background worker. | [station-auto-track-worker.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/station-auto-track-worker.mjs), [worker-main.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/worker-main.mjs) | [station-auto-track-worker.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/station-auto-track-worker.test.mjs), [worker-main.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/worker-main.test.mjs) | No related source linked. | source, unit |
| V3 · **Present** | V3 has worker-owned auto-track and an operational station read path in its current branch snapshot. | [station-auto-track-worker.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/station-auto-track-worker.mjs), [station-autotrack-schedule.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/station-autotrack-schedule.mjs), [worker-main.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/server/worker-main.mjs) | [station-auto-track-worker.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/station-auto-track-worker.test.mjs), [station-autotrack-schedule.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/station-autotrack-schedule.test.mjs), [worker-main.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/server/worker-main.test.mjs) | No related source linked. | source, unit |

**Approved behavior:** A leased server worker advances due progress; browsers do not submit progress ticks. Retries and worker restarts cannot duplicate accepted progress.
**Open decisions:** Production supervision and measured load remain unverified.

**Inherited V2 acceptance record (not rerun for this guide):**
- `track-due-once`: A due station action advances once and respects pause and target limits. — **PASS (worker-test)**
- `worker-recovery`: Worker restart or stale lease does not duplicate committed progress. — **PASS (handoff)**

---

<a id="cap-production-rules"></a>

### CAP-PRODUCTION-RULES — Production rule checks

**Category:** Production · **Inherited V2 decision:** approved · **Inherited V2 release scope:** current · **Legacy catalog delivery record:** implemented

**Purpose:** Managers define production rules that warn or block run start according to the approved rule mode.

**Strongest version:** V2 — V2 has both the server enforcement path and regression tests; V3 evidence is database-focused and its own matrix marks the manager surface pending.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Present** | V1 has manager-configured production rules and run-start checks. | [productionRules.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/productionRules.ts), [ProductionRulesManager.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/ProductionRulesManager.tsx) | [productionRules.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/productionRules.test.ts), [productionRulesExceptions.test.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/productionRulesExceptions.test.tsx) | No related source linked. | source, unit |
| V2 · **Present** | V2 enforces strict/flexible production rules in server/database run-start paths. | [0008-production-rule-enforcement.sql](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/db/0008-production-rule-enforcement.sql), [run-service.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/run-service.mjs) | [0008-production-rule-enforcement.test.sql](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/db/0008-production-rule-enforcement.test.sql), [run-service.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/run-service.test.mjs) | No related source linked. | source, unit, database |
| V3 · **Partial** | V3 enforces rules in the database and exposes generic reviewed production-rule catalog editing; a dedicated V1-style rule manager is not established. | [0008-production-rule-enforcement.sql](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/db/0008-production-rule-enforcement.sql), [SetupPage.tsx](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/client/src/pages/SetupPage.tsx), [CatalogRecordEditor.tsx](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/client/src/components/CatalogRecordEditor.tsx) | [0008-production-rule-enforcement.test.sql](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/db/0008-production-rule-enforcement.test.sql) | [feature-matrix.md](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/research/feature-matrix.md) | source, database |

**Approved behavior:** Flexible rules warn while strict rules block Start. Rules do not run merely because imported or previewed.

**Inherited V2 acceptance record (not rerun for this guide):**
- `rule-mode`: Strict rules block invalid Start and flexible rules report a warning. — **PASS (rules-test)**

---

<a id="cap-production-stations"></a>

### CAP-PRODUCTION-STATIONS — Production station workflows

**Category:** Production · **Inherited V2 decision:** approved · **Inherited V2 release scope:** current · **Legacy catalog delivery record:** implemented

**Purpose:** Operators record production progress for the approved line and finishing stations.

**Strongest version:** TIE — V1 is the richest floor-workflow reference, while V2 and V3 provide canonical server-owned stations. The linked evidence does not establish a single version as best across every station; verify station-specific math and persistence before porting.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Present** | V1 has floor-facing run, dough, sauce, frontline, packaging, and other station surfaces. | [LiveRunTabContent.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/live-stations/LiveRunTabContent.tsx), [LiveDoughTabContent.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/live-stations/LiveDoughTabContent.tsx), [home.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/pages/home.tsx) | [useRunLifecycleManager.test.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/hooks/useRunLifecycleManager.test.tsx), [useAutoTrack.serverSchedule.test.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/hooks/__tests__/useAutoTrack.serverSchedule.test.tsx) | No related source linked. | source, unit |
| V2 · **Present** | V2 has server-owned station workflows and browser sync coverage. | [station-workflows.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/station-workflows.mjs), [app.js](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/web/app.js) | [station-workflows.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/station-workflows.test.mjs), [station-sync.browser.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/e2e/station-sync.browser.test.mjs) | No related source linked. | source, unit, browser |
| V3 · **Present** | V3's current run cockpit has operational tabs and command-backed station updates. | [RunOperationalTabs.tsx](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/client/src/components/RunOperationalTabs.tsx), [RunOperationsPanel.tsx](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/client/src/components/RunOperationsPanel.tsx), [station-workflows.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/station-workflows.mjs) | [station-workflows.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/station-workflows.test.mjs), [station-sync.browser.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/e2e/station-sync.browser.test.mjs) | No related source linked. | source, unit, browser |

**Approved behavior:** Station changes are validated against canonical run revisions. Station-specific calculations and units must remain distinguishable.
**Open decisions:** Owner-approved floor examples remain needed for operational calculation verification.

**Inherited V2 acceptance record (not rerun for this guide):**
- `station-canonical-write`: Station edits and progress are validated and reflected in the canonical run. — **PASS (station-test)**
- `station-floor-math`: Station values agree with owner-approved floor examples. — **NOT RUN (handoff)**

---

<a id="cap-run-lifecycle"></a>

### CAP-RUN-LIFECYCLE — Canonical production run lifecycle

**Category:** Production · **Inherited V2 decision:** approved · **Inherited V2 release scope:** current · **Legacy catalog delivery record:** implemented

**Purpose:** Operators create, start, pause, resume, and complete a run with server-confirmed state.

**Strongest version:** V3 — V3 combines server-validated run snapshots with explicit command and revision boundaries, while V1 remains more locally rich and V2 has a strong canonical core.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Present** | V1 exposes run create/start/pause/resume/complete through the live lifecycle manager. | [useRunLifecycleManager.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/hooks/useRunLifecycleManager.ts) | [useRunLifecycleManager.test.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/hooks/useRunLifecycleManager.test.tsx), [useRunLifecycleManager.freeze.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/hooks/useRunLifecycleManager.freeze.test.ts) | No related source linked. | source, unit |
| V2 · **Present** | V2 run transitions are canonical server commands with exact retry handling. | [run-lifecycle.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/run-lifecycle.mjs), [run-service.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/run-service.mjs), [run-api.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/run-api.mjs) | [run-lifecycle.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/run-lifecycle.test.mjs), [run-service.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/run-service.test.mjs), [run-api.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/run-api.test.mjs) | No related source linked. | source, unit |
| V3 · **Present** | V3 creates planned runs from reviewed setup and applies revision-fenced lifecycle commands. | [run-lifecycle.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/run-lifecycle.mjs), [run-service.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/run-service.mjs), [run-api.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/server/run-api.mjs) | [run-lifecycle.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/run-lifecycle.test.mjs), [run-service.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/run-service.test.mjs), [run-api.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/server/run-api.test.mjs) | No related source linked. | source, unit |

**Approved behavior:** The server owns canonical lifecycle state, revisions, receipts, and timestamps. A retry of an accepted command does not duplicate its effect.

**Inherited V2 acceptance record (not rerun for this guide):**
- `run-transition`: Allowed lifecycle transitions persist canonical state and reject stale revisions. — **PASS (run-test)**
- `run-retry`: Exact retries return the prior outcome without a second transition. — **PASS (handoff)**

---

<a id="cap-run-outcomes"></a>

### CAP-RUN-OUTCOMES — Actual output and waste capture

**Category:** Production · **Inherited V2 decision:** candidate · **Inherited V2 release scope:** none · **Legacy catalog delivery record:** not-started

**Purpose:** Operators record actual cases and waste separately from target quantities.

**Strongest version:** V3 — V3 is the only pinned snapshot with a dedicated actual-output/waste UI and tested outcome command.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Partial** | V1 records completed-run state and progress; the equivalent explicit actual-cases/waste command is not established. | [completedHistorySync.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/completedHistorySync.ts), [useRunLifecycleManager.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/hooks/useRunLifecycleManager.ts) | [completedHistorySync.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/completedHistorySync.test.ts) | No related source linked. | source, unit |
| V2 · **Partial** | V2 records actual station progress and inventory consumption, but no equivalent dedicated outcome capture command was found. | [run-service.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/run-service.mjs), [0006-run-inventory-linkage.sql](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/db/0006-run-inventory-linkage.sql) | [run-service.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/run-service.test.mjs), [0006-run-inventory-linkage.test.sql](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/db/0006-run-inventory-linkage.test.sql) | No related source linked. | source, unit, database |
| V3 · **Present** | V3 has an actual-cases and waste panel with an idempotent server outcome command. | [RunOutcomePanel.tsx](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/client/src/components/RunOutcomePanel.tsx), [run-outcome-service.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/run-outcome-service.mjs), [0030-run-outcome-command.sql](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/db/0030-run-outcome-command.sql) | [run-outcome-service.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/run-outcome-service.test.mjs), [0030-run-outcome-command.test.sql](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/db/0030-run-outcome-command.test.sql) | No related source linked. | source, unit, database |

**Approved behavior:** None recorded; this remains a candidate or non-requirement.

---

<a id="cap-run-stoppages"></a>

### CAP-RUN-STOPPAGES — Stoppages and operational notes

**Category:** Production · **Inherited V2 decision:** candidate · **Inherited V2 release scope:** none · **Legacy catalog delivery record:** not-started

**Purpose:** Operators record stoppages and run notes with an attributed operational history.

**Strongest version:** V3 — V3 combines a current stoppages surface with explicit server-side operational commands; V1 is the richer historical UI reference.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Present** | V1 has a dedicated live stoppages tab and lifecycle controls. | [LiveStoppagesTabContent.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/live-stations/LiveStoppagesTabContent.tsx), [useRunLifecycleManager.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/hooks/useRunLifecycleManager.ts) | [useRunLifecycleManager.test.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/hooks/useRunLifecycleManager.test.tsx) | No related source linked. | source, unit |
| V2 · **Partial** | V2 records pause intervals and events but a full dedicated stoppage/note workflow is not established. | [run-lifecycle.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/run-lifecycle.mjs), [manager-operations.js](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/web/manager-operations.js) | [run-lifecycle.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/run-lifecycle.test.mjs) | No related source linked. | source, unit |
| V3 · **Present** | V3 has a stoppages tab and server-owned run-operations commands. | [RunOperationalTabs.tsx](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/client/src/components/RunOperationalTabs.tsx), [run-operations-service.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/run-operations-service.mjs), [0017-run-operations.sql](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/db/0017-run-operations.sql) | [run-operations-service.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/run-operations-service.test.mjs), [0017-run-operations.test.sql](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/db/0017-run-operations.test.sql) | No related source linked. | source, unit, database |

**Approved behavior:** None recorded; this remains a candidate or non-requirement.

---

<a id="cap-allergen-evidence"></a>

### CAP-ALLERGEN-EVIDENCE — Allergen review and run visibility

**Category:** Quality · **Inherited V2 decision:** approved · **Inherited V2 release scope:** current · **Legacy catalog delivery record:** in-progress

**Purpose:** Staff review ingredient allergen mappings and distinguish known, reviewed-empty, and unknown run states.

**Strongest version:** V1 — V1 is the only snapshot with explicit allergen mapping and run-footprint surfaces plus tests; V2/V3 remain narrower or unverified.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Present** | V1 includes ingredient allergen mappings, run visibility, and review activity. | [IngredientAllergenMappingManager.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/IngredientAllergenMappingManager.tsx), [RunAllergenFootprintPanel.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/RunAllergenFootprintPanel.tsx) | [allergen.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/allergen.test.ts), [RunAllergenFootprintPanel.test.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/RunAllergenFootprintPanel.test.tsx) | No related source linked. | source, unit |
| V2 · **Present** | V2 freezes ingredient identity and reviewed allergen facts into new run snapshots, exposing unknown versus reviewed-empty states; older runs remain unknown. | [qc-api.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/qc-api.mjs), [0009-qc-ingredient-links.sql](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/db/0009-qc-ingredient-links.sql) | [qc-api.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/qc-api.test.mjs), [0009-qc-ingredient-links.test.sql](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/db/0009-qc-ingredient-links.test.sql) | No related source linked. | source, unit, database |
| V3 · **Not verified** | The V3 QC service exists, but no dedicated allergen mapping or run-footprint path was found in this audited source set. | [qc-service.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/qc-service.mjs) | [qc-service.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/qc-service.test.mjs) | [feature-matrix.md](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/research/feature-matrix.md) | source, unit |

**Approved behavior:** Missing/unreviewed mapping is unknown; reviewed-empty is distinct. Derived allergen status remains distinct from any manual run label. Badges use text/icon and do not rely on color alone.
**Open decisions:** Any clearance, cross-contact, label, or blocking policy requires qualified owner approval.

**Inherited V2 acceptance record (not rerun for this guide):**
- `allergen-states`: Unknown, reviewed-empty, and known allergens remain distinguishable. — **no result recorded**
- `allergen-badge`: Run/station status has accessible text plus an icon, not color alone. — **no result recorded**

---

<a id="cap-qc-checkpoints"></a>

### CAP-QC-CHECKPOINTS — QC checkpoints and review flags

**Category:** Quality · **Inherited V2 decision:** approved · **Inherited V2 release scope:** current · **Legacy catalog delivery record:** not-started

**Purpose:** Authorized QC staff record source-bounded checkpoint observations and managers mark records for review.

**Strongest version:** V2 — V2 has the most explicit dedicated checkpoint-review persistence; V1 has broader UI review behavior and V3 has a narrower run-verification slice.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Present** | V1 provides QC plans, checklist-like review, and review flags in floor-facing UI. | [QcPlanningView.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/QcPlanningView.tsx), [QcRecipeReview.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/QcRecipeReview.tsx) | [QcPlanningView.test.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/QcPlanningView.test.tsx), [QcWorkflowTab.test.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/QcWorkflowTab.test.tsx) | No related source linked. | source, unit |
| V2 · **Present** | V2 has checkpoint-review schema and authenticated review operations. | [qc-api.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/qc-api.mjs), [0011-qc-checkpoint-review.sql](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/db/0011-qc-checkpoint-review.sql) | [qc-api.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/qc-api.test.mjs), [0011-qc-checkpoint-review.test.sql](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/db/0011-qc-checkpoint-review.test.sql) | No related source linked. | source, unit, database |
| V3 · **Partial** | V3 has run verification and review evidence, but broader checkpoint parity with V1/V2 is not claimed. | [QcRunVerification.tsx](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/client/src/components/QcRunVerification.tsx), [qc-service.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/qc-service.mjs), [0026-qc-run-verification.sql](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/db/0026-qc-run-verification.sql) | [qc-service.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/qc-service.test.mjs), [0026-qc-run-verification.test.sql](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/db/0026-qc-run-verification.test.sql), [qc.browser.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/e2e/qc.browser.test.mjs) | No related source linked. | source, unit, database, browser |

**Approved behavior:** A review flag means needs review, not a production/shipping hold. No threshold or compliance result is inferred without an approved reference.
**Open decisions:** Any evaluated limit, retention change, or enforcement requires qualified policy approval.

**Inherited V2 acceptance record (not rerun for this guide):**
- `checkpoint-audit`: Checkpoint observations and corrections preserve actor, server time, and history. — **no result recorded**
- `checkpoint-review`: Review flags communicate review-needed state without blocking production. — **no result recorded**

---

<a id="cap-qc-evidence"></a>

### CAP-QC-EVIDENCE — Run-linked quality records

**Category:** Quality · **Inherited V2 decision:** approved · **Inherited V2 release scope:** current · **Legacy catalog delivery record:** in-progress

**Purpose:** Authorized staff record bounded quality observations and managers review history without implying certification.

**Strongest version:** V1 — V1 has the broadest audited QC workflow surface; V2 provides a strong authenticated foundation, while V3 currently covers a narrower reviewed slice.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Present** | V1 has multiple QC workflow, planning, recipe review, and history screens. | [QcWorkflowTab.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/QcWorkflowTab.tsx), [QualityHistoryTab.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/QualityHistoryTab.tsx), [QcPlanningView.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/QcPlanningView.tsx) | [QcWorkflowTab.test.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/QcWorkflowTab.test.tsx), [QcPlanningView.test.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/QcPlanningView.test.tsx) | No related source linked. | source, unit |
| V2 · **Present** | V2 has authenticated QC APIs and bounded quality workflow persistence. | [qc-api.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/qc-api.mjs), [0008-qc-workflows.sql](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/db/0008-qc-workflows.sql) | [qc-api.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/qc-api.test.mjs), [0008-qc-workflows.test.sql](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/db/0008-qc-workflows.test.sql), [qc-workflow.browser.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/e2e/qc-workflow.browser.test.mjs) | No related source linked. | source, unit, database, browser |
| V3 · **Partial** | V3 has QC records, targets, run verification, and browser/database tests; the complete V1 QC surface is not established. | [qc-service.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/qc-service.mjs), [QcPage.tsx](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/client/src/pages/QcPage.tsx), [QcRunVerification.tsx](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/client/src/components/QcRunVerification.tsx), [0026-qc-run-verification.sql](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/db/0026-qc-run-verification.sql) | [qc-service.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/qc-service.test.mjs), [0026-qc-run-verification.test.sql](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/db/0026-qc-run-verification.test.sql), [qc.browser.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/e2e/qc.browser.test.mjs) | No related source linked. | source, unit, database, browser |

**Approved behavior:** Unknown or unevaluated stays distinct from pass. QC observations do not block production/shipping or claim regulatory compliance. Corrections and review history remain attributed.
**Open decisions:** Qualified references, tolerances, and retention changes need separate explicit approval.

**Inherited V2 acceptance record (not rerun for this guide):**
- `qc-unknown`: Missing target/reference yields not evaluated, not an assumed pass. — **no result recorded**
- `qc-history`: Authorized corrections are attributable and visible in history. — **no result recorded**
- `qc-nonblocking`: QC records do not silently block production or shipping. — **no result recorded**

---

<a id="cap-app-updates"></a>

### CAP-APP-UPDATES — Safe application updates

**Category:** Reliability · **Inherited V2 decision:** approved · **Inherited V2 release scope:** current · **Legacy catalog delivery record:** not-started

**Purpose:** Staff can identify and apply non-critical web/PWA updates without losing active work.

**Strongest version:** V1 — V1's update coordinator and recovery tests cover the strongest active-work safety contract; V2/V3 have useful worker-level safeguards.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Present** | V1 coordinates safe PWA updates and recovery while preserving user-controlled reloads. | [pwaUpdateChecks.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/pwaUpdateChecks.ts), [pwaUpdateCoordinator.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/pwaUpdateCoordinator.ts), [pwaUpdateRecovery.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/pwaUpdateRecovery.ts) | [pwaUpdateChecks.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/pwaUpdateChecks.test.ts), [pwaUpdateCoordinator.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/pwaUpdateCoordinator.test.ts), [pwaUpdateRecovery.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/pwaUpdateRecovery.test.ts) | No related source linked. | source, unit |
| V2 · **Present** | V2 has service-worker update/migration handling and browser regression coverage. | [service-worker.js](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/web/service-worker.js) | [service-worker.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/web/service-worker.test.mjs), [service-worker-migration.browser.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/e2e/service-worker-migration.browser.test.mjs) | No related source linked. | source, unit, browser |
| V3 · **Partial** | V3 has a service worker and migration tests; user-controlled recovery across active work is not established by this evidence. | [service-worker.js](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/web/service-worker.js) | [service-worker.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/web/service-worker.test.mjs), [service-worker-migration.browser.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/e2e/service-worker-migration.browser.test.mjs) | No related source linked. | source, unit, browser |

**Approved behavior:** An update does not force reload during active production work. Unavailable update checks have a clear fallback. Unsaved or unconfirmed work is preserved.
**Open decisions:** Physical installed-PWA behavior remains separate evidence.

**Inherited V2 acceptance record (not rerun for this guide):**
- `update-no-loss`: An available update does not discard active or pending work. — **no result recorded**
- `update-fallback`: Unavailable or failed checks leave production controls usable. — **no result recorded**

---

<a id="cap-multidevice-offline"></a>

### CAP-MULTIDEVICE-OFFLINE — Shared runs and read-only offline access

**Category:** Reliability · **Inherited V2 decision:** approved · **Inherited V2 release scope:** current · **Legacy catalog delivery record:** implemented

**Purpose:** Multiple signed-in devices share the same run, and disconnected users can inspect cached state without writing.

**Strongest version:** TIE — V2 and V3 share the strongest explicit canonical-server/read-only-offline boundary. The source and browser-test pointers do not establish a defensible superiority between them.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Present** | V1 includes shared-state synchronization and local offline write/reconciliation paths. | [storage.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/storage.ts), [syncPushQueue.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/syncPushQueue.ts) | [syncPushQueue.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/syncPushQueue.test.ts), [homeSyncBoundary.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/homeSyncBoundary.test.ts) | No related source linked. | source, unit |
| V2 · **Present** | V2 is designed around canonical server revisions and cached read-only state when disconnected. | [service-worker.js](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/web/service-worker.js), [main.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/main.mjs) | [service-worker.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/web/service-worker.test.mjs), [service-worker-migration.browser.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/e2e/service-worker-migration.browser.test.mjs), [station-sync.browser.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/e2e/station-sync.browser.test.mjs) | No related source linked. | source, unit, browser |
| V3 · **Present** | V3 has server-backed shared runs, read-only offline boundaries, and service-worker/station-sync browser tests; disconnected writes are intentionally excluded. | [service-worker.js](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/web/service-worker.js), [index.ts](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/client/src/api/index.ts), [run-api.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/server/run-api.mjs) | [service-worker.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/web/service-worker.test.mjs), [service-worker-migration.browser.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/e2e/service-worker-migration.browser.test.mjs), [station-sync.browser.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/e2e/station-sync.browser.test.mjs) | [feature-matrix.md](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/research/feature-matrix.md) | source, unit, browser |

**Approved behavior:** The server remains canonical across devices. Disconnected state is read-only and reconnect adopts confirmed server state.
**Open decisions:** Physical Android/iOS wake and device handoff remain unverified.

**Inherited V2 acceptance record (not rerun for this guide):**
- `peer-convergence`: Two signed-in sessions converge on the canonical run after accepted changes. — **PASS (handoff)**
- `offline-read-only`: Offline cached views clearly remain read-only until canonical reconnect. — **PASS (handoff)**

---

<a id="cap-offline-writes"></a>

### CAP-OFFLINE-WRITES — Offline write access

**Category:** Reliability · **Inherited V2 decision:** out-of-scope · **Inherited V2 release scope:** none · **Legacy catalog delivery record:** not-started

**Purpose:** Allow users to submit production changes while disconnected from the canonical server.

**Strongest version:** V1 — V1 is the only snapshot with offline write queues. This historical capability is not an approved V2/V3 requirement.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Present** | V1 supports local write queues and later synchronization/reconciliation. | [storage.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/storage.ts), [syncPushQueue.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/syncPushQueue.ts) | [syncPushQueue.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/syncPushQueue.test.ts), [syncRetry.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/syncRetry.test.ts) | No related source linked. | source, unit |
| V2 · **Intentionally excluded** | Offline mutation is explicitly outside the successor's read-only disconnected boundary. | No implementation path found at this revision. | No test path linked at this revision. | [gaps.md](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/research/gaps.md) | source |
| V3 · **Intentionally excluded** | V3 preserves the no-write-without-server rule; no offline mutation queue exists in the audited client. | No implementation path found at this revision. | No test path linked at this revision. | [feature-matrix.md](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/research/feature-matrix.md) | source |

**Approved behavior:** Cached offline state is read-only until reconnect and server confirmation.
**Open decisions:** Reconsider only after an explicit owner scope change and conflict/safety review.

**Inherited V2 acceptance record (not rerun for this guide):**
- `offline-no-write`: Disconnected sessions cannot commit production changes. — **NOT RUN (gaps)**

---

<a id="cap-die-defaults"></a>

### CAP-DIE-DEFAULTS — Reviewed die and line defaults

**Category:** Setup · **Inherited V2 decision:** approved · **Inherited V2 release scope:** current · **Legacy catalog delivery record:** implemented

**Purpose:** Managers review die defaults and run setup applies active values without overwriting explicit operator choices.

**Strongest version:** V3 — V3 ties the reviewed defaults to server validation and manager editing, with persistence tests.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Present** | V1 has reviewed die defaults and import/run setup behavior. | [dieDefaults.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/dieDefaults.ts), [DieLineDefaultsManager.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/DieLineDefaultsManager.tsx) | [dieDefaults.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/dieDefaults.test.ts), [dieLineDefaultsServer.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/dieLineDefaultsServer.test.ts) | No related source linked. | source, unit |
| V2 · **Present** | V2 stores reviewed die defaults and applies active values to run setup. | [die-defaults.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/die-defaults.mjs), [0008-reviewed-die-defaults.sql](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/db/0008-reviewed-die-defaults.sql) | [die-defaults.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/die-defaults.test.mjs), [0008-reviewed-die-defaults.test.sql](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/db/0008-reviewed-die-defaults.test.sql) | No related source linked. | source, unit, database |
| V3 · **Present** | V3 has reviewed die defaults with manager UI and database coverage. | [die-defaults.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/die-defaults.mjs), [ReviewedDieDefaults.tsx](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/client/src/components/ReviewedDieDefaults.tsx), [0008-reviewed-die-defaults.sql](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/db/0008-reviewed-die-defaults.sql) | [die-defaults.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/die-defaults.test.mjs), [0008-reviewed-die-defaults.test.sql](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/db/0008-reviewed-die-defaults.test.sql) | No related source linked. | source, unit, database |

**Approved behavior:** Imported values remain suggestions until reviewed. Defaults fill only eligible blanks and do not alter active-run snapshots. Bought crust setups do not acquire a die.

**Inherited V2 acceptance record (not rerun for this guide):**
- `die-review`: Unreviewed values are not used as active defaults. — **PASS (die-test)**
- `die-snapshot`: Default changes do not mutate existing run snapshots. — **PASS (next-handoff)**

---

<a id="cap-export-recipes"></a>

### CAP-EXPORT-RECIPES — Recipe and specification export

**Category:** Setup · **Inherited V2 decision:** candidate · **Inherited V2 release scope:** none · **Legacy catalog delivery record:** not-started

**Purpose:** Managers export supported recipe/setup information for review or portability.

**Strongest version:** V1 — V1 is the only audited product snapshot with dedicated recipe/specification export sources and tests.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Present** | V1 has specification and recipe export paths with workbook tests. | [specExport.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/specExport.ts), [specExportWorkbook.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/specExportWorkbook.ts) | [specExport.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/specExport.test.ts), [specExportWorkbook.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/specExportWorkbook.test.ts) | No related source linked. | source, unit |
| V2 · **Not verified** | V2's V2-specific namespace has no verified recipe export; co-located legacy V1 exporter code is not counted as V2 parity. | No implementation path found at this revision. | No test path linked at this revision. | [NEXT-PHASE-HANDOFF.md](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/research/NEXT-PHASE-HANDOFF.md) | source |
| V3 · **Missing** | No recipe/setup export workflow was found in the audited V3 source tree. | No implementation path found at this revision. | No test path linked at this revision. | [feature-matrix.md](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/research/feature-matrix.md) | source |

**Approved behavior:** None recorded; this remains a candidate or non-requirement.
**Open decisions:** Decide whether manager-facing specification export belongs in a future version and what data it may include.

---

<a id="cap-fill-missing"></a>

### CAP-FILL-MISSING — Review missing setup values

**Category:** Setup · **Inherited V2 decision:** candidate · **Inherited V2 release scope:** none · **Legacy catalog delivery record:** not-started

**Purpose:** Operators can inspect missing setup fields and explicitly use supported learned values without silent application.

**Strongest version:** V3 — V3 has an explicit no-AI server scan and learned-value persistence boundary; V1 remains the source for richer field-priority behavior.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Present** | V1 has a fill-missing panel, deterministic priorities, and learned-value support. | [fillMissing.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/fillMissing.ts), [FillMissingPanel.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/FillMissingPanel.tsx) | [fillMissing.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/fillMissing.test.ts), [FillMissingPanel.access.test.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/FillMissingPanel.access.test.tsx) | No related source linked. | source, unit |
| V2 · **Not verified** | Co-located V1 fill-missing source does not establish a V2-specific workflow. | No implementation path found at this revision. | No test path linked at this revision. | [v1-to-v2.md](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/research/v1-to-v2.md) | source |
| V3 · **Present** | V3 has a run-cockpit scan service and learned-values persistence with no runtime AI. | [fill-missing-scan-service.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/fill-missing-scan-service.mjs), [fill-missing.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/fill-missing.mjs), [RunOperationalTabs.tsx](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/client/src/components/RunOperationalTabs.tsx), [0029-fill-missing-learned-values.sql](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/db/0029-fill-missing-learned-values.sql) | [fill-missing-scan-service.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/fill-missing-scan-service.test.mjs), [fill-missing.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/fill-missing.test.mjs), [0029-fill-missing-learned-values.test.sql](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/db/0029-fill-missing-learned-values.test.sql) | No related source linked. | source, unit, database |

**Approved behavior:** None recorded; this remains a candidate or non-requirement.

---

<a id="cap-recipe-management"></a>

### CAP-RECIPE-MANAGEMENT — Linked recipe and formula management

**Category:** Setup · **Inherited V2 decision:** candidate · **Inherited V2 release scope:** none · **Legacy catalog delivery record:** not-started

**Purpose:** Managers edit named dough, sauce, cheese and mix formulas and understand how those links feed product setup.

**Strongest version:** V1 — V1 has the richest specialized recipe editing and linked-profile behavior; carry its semantics forward without copying its older persistence boundary.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Present** | V1 has dedicated named recipe, cheese, and mix managers connected to setup profiles. | [NamedRecipesManager.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/NamedRecipesManager.tsx), [CheeseRecipesManager.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/CheeseRecipesManager.tsx), [MixesManager.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/MixesManager.tsx) | [CheeseRecipesManager.shares.test.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/__tests__/CheeseRecipesManager.shares.test.tsx), [mixes.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/mixes.test.ts) | No related source linked. | source, unit |
| V2 · **Partial** | V2 has reviewed recipe/setup catalogs and mix planning, but dedicated V1-style recipe editing parity is not established. | [setup-catalog-csv.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/setup-catalog-csv.mjs), [setup-catalog.js](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/web/setup-catalog.js) | [setup-catalog-csv.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/setup-catalog-csv.test.mjs) | No related source linked. | source, unit |
| V3 · **Partial** | V3 has generic catalog/master editors and mix management; complete V1 named-recipe/dough-variant/cheese editor parity is not verified. | [CatalogRecordEditor.tsx](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/client/src/components/CatalogRecordEditor.tsx), [MixRecipeManager.tsx](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/client/src/components/MixRecipeManager.tsx), [setup-master-records.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/setup-master-records.mjs) | [setup-master-records.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/setup-master-records.test.mjs), [setup-catalog.browser.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/e2e/setup-catalog.browser.test.mjs) | No related source linked. | source, unit, browser |

**Approved behavior:** None recorded; this remains a candidate or non-requirement.

---

<a id="cap-setup-catalog"></a>

### CAP-SETUP-CATALOG — Reviewed production setup catalog

**Category:** Setup · **Inherited V2 decision:** approved · **Inherited V2 release scope:** current · **Legacy catalog delivery record:** implemented

**Purpose:** Managers maintain facility production setup and master data through validated, reviewable imports.

**Strongest version:** V3 — V3 combines keyed setup records, explicit review/apply boundaries, editors, and browser evidence; V1 remains the richer profile-oriented mental model.

| Version | Availability and observed scope | Implementation | Tests | Related evidence | Evidence levels |
|---|---|---|---|---|---|
| V1 · **Present** | V1 uses brand/flavor setup profiles and linked recipe pools with manager editing. | [SetupProfileEditor.tsx](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/components/SetupProfileEditor.tsx), [profileAutofill.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/profileAutofill.ts), [masterData.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/masterData.ts) | [profileAutofill.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/profileAutofill.test.ts), [masterData.test.ts](https://github.com/ravenslight2010/Production-run-calculator/blob/8769908bc25f5ed05943d1a2e50f34dee108b91a/artifacts/run-calculator/src/masterData.test.ts) | No related source linked. | source, unit |
| V2 · **Present** | V2 has reviewed setup CSV/catalog primitives and a server-owned product/setup model. | [setup-catalog-csv.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/setup-catalog-csv.mjs), [api.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/api.mjs), [setup-catalog.js](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/web/setup-catalog.js) | [setup-catalog-csv.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/core/setup-catalog-csv.test.mjs), [api.test.mjs](https://github.com/ravenslight2010/Replit-v2-main/blob/b28f1264fa27b28013aca1f8339836908650bd8e/v2/server/api.test.mjs) | No related source linked. | source, unit |
| V3 · **Present** | V3 includes setup catalog CSV, master-record services, React editors, and explicit review history. | [setup-catalog-csv.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/setup-catalog-csv.mjs), [setup-master-records.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/setup-master-records.mjs), [CatalogRecordEditor.tsx](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/client/src/components/CatalogRecordEditor.tsx), [SetupPage.tsx](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/client/src/pages/SetupPage.tsx) | [setup-catalog-csv.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/setup-catalog-csv.test.mjs), [setup-master-records.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/core/setup-master-records.test.mjs), [setup-catalog.browser.test.mjs](https://github.com/ravenslight2010/Production-assistant-v3/blob/fe25508213e53cc0af0850f1bedb72d81ff51813/e2e/setup-catalog.browser.test.mjs) | No related source linked. | source, unit, browser |

**Approved behavior:** Imported mappings remain reviewable and unknown links are not guessed. V2 setup data remains isolated from V1 schemas and production records.
**Open decisions:** Actual row-level cutover requires approved mappings and separate source/destination authorization.

**Inherited V2 acceptance record (not rerun for this guide):**
- `setup-review-apply`: Manager can stage, review, apply, and inspect setup import history. — **PASS (setup-test)**
- `setup-no-guess`: Unknown identities and unsupported fields remain unresolved rather than guessed. — **PASS (handoff)**

---

## V3 gaps and decisions to verify next

This list is derived from V3 availability, not an automatic port backlog or approval of the inherited V2 scope. Excluded features are omitted. Confirm current source and owner intent before implementation.

| Capability | V3 state | Next evidence or decision |
|---|---|---|
| [Staff password recovery](#cap-staff-recovery) | Partial | No email/SMS or external identity provider is approved by this scope. |
| [Safe V1-to-V2 cutover boundary](#cap-cutover-boundary) | Partial | Actual transfer mappings, source/destination authorization, archive retention, and cutover timing are not decided here. |
| [Restricted read-only V1 history archive](#cap-v1-readonly-archive) | Missing | Decide whether an archive is needed, who may access it, and how long it may be retained. |
| [Accessible responsive operations](#cap-accessibility-responsive) | Partial | Physical Android/iOS and screen-reader verification remain unrun where noted. |
| [Cast production status to screens](#cap-cast-screens) | Missing | Whether a shared display is needed and what information it may show. |
| [Scheduled recurring imports](#cap-import-scheduling) | Missing | Confirm a recurring source, asynchronous authorization model, and recovery requirements before approving scope. |
| [Reported issue and incident queue](#cap-incident-queue) | Missing | Decide whether to add the queue and define visibility, retention, and action ownership. |
| [Native mobile application](#cap-native-mobile) | Missing | Whether there is a user need and whether native mobile belongs in a later release. |
| [Proactive notification preferences](#cap-notification-preferences) | Missing | Decide which notification types are useful and how permissions, privacy, and delivery are handled. |
| [Sandbox operating mode](#cap-sandbox-mode) | Missing | Decide whether practice mode is needed and define isolation, identity, and data-retention boundaries. |
| [Finished-case corrections](#cap-finished-goods) | Partial | Correction/return semantics require the specific accepted task decision before implementing new cases. |
| [Freezer pulls and cycle counts](#cap-freezer-cycle-counts) | Partial | Any new timing, waste, or return policy remains owner-controlled. |
| [Export warehouse records](#cap-warehouse-export) | Missing | Any additional export fields or retention behavior require explicit review. |
| [Manager action queue and operational history](#cap-manager-operations) | Partial | Retention period and external notification delivery remain owner-controlled. |
| [Manager operational diagnostics](#cap-operational-diagnostics) | Partial | Confirm the intended V3 workflow, compare the linked strongest implementation, then verify the missing portion. |
| [Run history and operational reports](#cap-run-history-reporting) | Partial | Retention and external notification delivery remain owner-controlled. |
| [Isolated V2 deployment and worker](#cap-deployment-boundary) | Partial | Separate project/database provisioning and production privilege review remain outstanding. |
| [Production rule checks](#cap-production-rules) | Partial | Confirm the intended V3 workflow, compare the linked strongest implementation, then verify the missing portion. |
| [Allergen review and run visibility](#cap-allergen-evidence) | Not verified | Any clearance, cross-contact, label, or blocking policy requires qualified owner approval. |
| [QC checkpoints and review flags](#cap-qc-checkpoints) | Partial | Any evaluated limit, retention change, or enforcement requires qualified policy approval. |
| [Run-linked quality records](#cap-qc-evidence) | Partial | Qualified references, tolerances, and retention changes need separate explicit approval. |
| [Safe application updates](#cap-app-updates) | Partial | Physical installed-PWA behavior remains separate evidence. |
| [Recipe and specification export](#cap-export-recipes) | Missing | Decide whether manager-facing specification export belongs in a future version and what data it may include. |
| [Linked recipe and formula management](#cap-recipe-management) | Partial | Confirm the intended V3 workflow, compare the linked strongest implementation, then verify the missing portion. |

## Evidence boundaries

This is a bounded source-tree comparison of the pinned public GitHub snapshots, not a complete history or release qualification. V2 means V2-specific product code under its v2 namespace; co-located legacy V1 files are not automatically V2 parity. V3's checked-in feature matrix is an older planning/status snapshot and must not override newer implementation, tests, or approved decisions. Source paths identify implementation evidence; test paths identify evidence layer only, not a claim that tests were rerun for this guide. Private workbooks, expected parser outputs, production data, credentials, and live deployment state are excluded.

The original V1 production database, customer records, credentials, sessions, and runtime behavior are not recovered or represented here. Private workbook content and expected parser outputs are excluded. A missing source path, stale matrix, or unrun test is not silently upgraded into a completeness claim.

The V3 matrix is an orientation source only and predates some implementation work in the audited V3 revision. Current V3 source, migrations, tests, and approved decisions take precedence; all statuses above are attached to the explicit commit snapshots.

This guide is not a release approval. Production qualification, physical-device coverage, deployment state, and any decision to port historical behavior remain separate.

Backup restoration, production access grants, physical-device qualification, and release approval have not been verified by this comparison. Do not infer them from a build, a health endpoint, browser emulation, a run command, or the presence of migration files.

**V3 copy:** synchronize this complete generated file to `agents/memory/version-feature-guide.md` in ravenslight2010/Production-assistant-v3. During each sync, compare the copies byte-for-byte and record the shared catalog revision and source baselines.
