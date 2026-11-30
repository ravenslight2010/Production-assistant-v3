import createClient from "openapi-typesafe-fetch";
import { nextRunsListPollDelayMs } from "../../../web/runs-list-cadence.mjs";
import { nextOperationalPollDelayMs } from "../../../web/operational-cadence.mjs";
import type { components, paths } from "./schema";

const client = createClient<paths>({ baseUrl: "/" });

export type AuthSession = components["schemas"]["AuthSession"];
export type Run = components["schemas"]["Run"];
export type RunProduct = components["schemas"]["RunProduct"];
export type RunStatus = Run["status"];
export type RunCommand = "start" | "pause" | "resume" | "complete";
export type RunCommandResult = { run: Run; conflict: boolean };
export type Stoppage = components["schemas"]["Stoppage"];
export type RunOperationType = components["schemas"]["RunOperationCommand"]["commandType"];
export type RunOperationDetails = components["schemas"]["RunOperationCommand"]["details"];
export type StopReasonSettings = components["schemas"]["StopReasonSettings"];
export type StationKey = "line" | "dough" | "cheese" | "pepperoni" | "sauce" | "frontline" | "packaging";
export type StaffDirectory = components["schemas"]["StaffDirectory"];
export type StaffAccount = components["schemas"]["StaffAccount"];
export type StaffInvitation = components["schemas"]["StaffInvitation"];
export type StaffInvitationSecret = components["schemas"]["StaffInvitationSecret"];
export type StaffInvitationMutation = components["schemas"]["StaffInvitationMutation"];
export type StaffInvitationAcceptance = components["schemas"]["StaffInvitationAcceptance"];
export type StaffSessionRevocation = components["schemas"]["StaffSessionRevocation"];
export type PasswordResetRequest = components["schemas"]["PasswordResetRequest"];
export type PasswordResetQueue = components["schemas"]["PasswordResetQueue"];
export type PasswordResetSecret = components["schemas"]["PasswordResetSecret"];
export type PasswordResetMutation = components["schemas"]["PasswordResetMutation"];
export type ScheduleCatalog = components["schemas"]["ScheduleCatalog"];
export type ProductionSchedule = Omit<components["schemas"]["ProductionSchedule"], "date"> & { date: string };
export type PlannedScheduleRun = components["schemas"]["PlannedScheduleRun"];
export type ScheduleBreak = components["schemas"]["ScheduleBreak"];
export type ScheduleCommand = components["schemas"]["ProductionScheduleCommandRequest"]["command"];
export type ScheduleCommandRequest = Omit<components["schemas"]["ProductionScheduleCommandRequest"], "date"> & { date: string };
export type ScheduleWorkbookPreview = components["schemas"]["ScheduleWorkbookPreviewResponse"]["preview"];
export type ScheduleImportSource = components["schemas"]["ScheduleImportSource"];
export type CanonicalScheduleImportRun = components["schemas"]["CanonicalScheduleImportRun"];
export type ScheduleImportSummary = components["schemas"]["ScheduleImportSummary"];
export type ScheduleImportDetail = components["schemas"]["ScheduleImportDetail"];
export type ScheduleImportStageRequest = components["schemas"]["ScheduleImportStageRequest"];
export type ScheduleImportActionRequest = components["schemas"]["ScheduleImportActionRequest"];
export type ScheduleImportActionResponse = Omit<components["schemas"]["ScheduleImportActionResponse"], "schedule"> & { schedule: ProductionSchedule };
export type SubstitutionOverlay = components["schemas"]["SubstitutionOverlay"];
export type SubstitutionRule = components["schemas"]["SubstitutionRule"];
export type SubstitutionProduct = components["schemas"]["SubstitutionProduct"];
export type SubstitutionCommandRequest = components["schemas"]["SubstitutionCommandRequest"];
export type MixRecipe = components["schemas"]["MixRecipe"];
export type MixRecipeInput = components["schemas"]["MixRecipeInput"];
export type MixRecipeCatalog = components["schemas"]["MixRecipeCatalog"];
export type MixRecipeCommand = components["schemas"]["MixRecipeCommand"];
export type MixRecipeCommandRequest = components["schemas"]["MixRecipeCommandRequest"];
export type MixPlan = components["schemas"]["MixPlan"];
export type MixPlanEntry = components["schemas"]["MixPlanEntry"];
export type MixPlanContribution = components["schemas"]["MixPlanContribution"];
export type MixPlanCommand = components["schemas"]["MixPlanCommandRequest"]["command"];
export type MixPlanCommandRequest = components["schemas"]["MixPlanCommandRequest"];
export type MixSurplus = components["schemas"]["MixSurplus"];
export type MixSurplusLot = components["schemas"]["MixSurplusLot"];
export type MixSurplusCommand = components["schemas"]["MixSurplusCommand"];
export type MixSurplusCommandRequest = components["schemas"]["MixSurplusCommandRequest"];
export type MixRecipeCommandResult = { catalog: MixRecipeCatalog; recipe: MixRecipe | null; replayed: boolean; conflict: boolean };
export type MixPlanCommandResult = { plan: MixPlan; replayed: boolean; conflict: boolean; reason: "finalized" | null };
export type MixSurplusCommandResult = { surplus: MixSurplus; replayed: boolean; conflict: boolean; reason: "over_allocation" | null };
export type QcDashboard = components["schemas"]["QcDashboard"];
export type QcRunRecord = components["schemas"]["QcRunRecord"];
export type QcTarget = components["schemas"]["QcTarget"];
export type QcWeightUnit = components["schemas"]["QcWeightUnit"];
export type QcLotRequest = components["schemas"]["QcLotRequest"];
export type QcWeightCheckRequest = components["schemas"]["QcWeightCheckRequest"];
export type QcBrixCheckRequest = components["schemas"]["QcBrixCheckRequest"];
export type QcComponentCheckRequest = components["schemas"]["QcComponentCheckRequest"];
export type QcAllergenReviewRequest = components["schemas"]["QcAllergenReviewRequest"];
export type QcCleaningRequest = components["schemas"]["QcCleaningRequest"];
export type QcCleaningVerificationRequest = components["schemas"]["QcCleaningVerificationRequest"];
export type QcSignOffRequest = components["schemas"]["QcSignOffRequest"];
export type QcTargetSaveRequest = components["schemas"]["QcTargetSaveRequest"];
export type QcReference = components["schemas"]["QcReference"];
export type QcReferenceVersion = components["schemas"]["QcReferenceVersion"];
export type QcReferences = components["schemas"]["QcReferences"];
export type QcReferencePublishRequest = components["schemas"]["QcReferencePublishRequest"];
export type QcReferenceStatusRequest = components["schemas"]["QcReferenceStatusRequest"];
export type QcLabelCheckRequest = components["schemas"]["QcLabelCheckRequest"];
export type QcDateCodeCheckRequest = components["schemas"]["QcDateCodeCheckRequest"];
export type QcPlanning = components["schemas"]["QcPlanning"];
export type QcPlanningList = components["schemas"]["QcPlanningList"];
export type QcPlanningItem = components["schemas"]["QcPlanningItem"];
export type QcPlanningReview = components["schemas"]["QcPlanningReview"];
export type QcPlanningReviewItems = components["schemas"]["QcPlanningReviewItems"];
export type QcPlanningReviewItem = QcPlanningReviewItems["items"][number];
export type QcPlanningListSaveRequest = components["schemas"]["QcPlanningListSaveRequest"];
export type QcPlanningReviewRequest = components["schemas"]["QcPlanningReviewRequest"];
export type QcPlanningReviewState = components["schemas"]["QcPlanningReviewState"];
export type QcPlanningMutationOutcome =
  | (components["schemas"]["QcPlanningMutationAccepted"] & { conflict: false })
  | (components["schemas"]["QcPlanningMutationConflict"] & { conflict: true });
export type QcReferenceMutationOutcome =
  | (components["schemas"]["QcReferenceMutationAccepted"] & { conflict: false })
  | (components["schemas"]["QcReferenceMutationConflict"] & { conflict: true });
export type QcRecordResult = components["schemas"]["QcRecordResult"];
export type QcSignOffConflict = components["schemas"]["QcSignOffConflict"];
export type QcSignOffOutcome =
  | (QcRecordResult & { conflict: false })
  | (QcSignOffConflict & { conflict: true });
export type QcTargetSaveAccepted = components["schemas"]["QcTargetSaveAccepted"];
export type QcTargetConflict = components["schemas"]["QcTargetConflict"];
export type QcTargetSaveOutcome =
  | { outcome: "accepted"; replayed: boolean; targets: QcTarget[]; target: QcTarget; conflict: false }
  | { outcome: "conflict"; replayed: boolean; targets: QcTarget[]; conflict: true };
export type SetupCatalogFamily = components["schemas"]["SetupCatalogStageResponse"]["family"];
export type SetupCatalogRecord = components["schemas"]["SetupCatalogRecord"];
export type SetupCatalogHistoryItem = components["schemas"]["SetupCatalogHistoryItem"];
export type SetupCatalogDetail = components["schemas"]["SetupCatalogDetail"];
export type SetupCatalogStageResponse = components["schemas"]["SetupCatalogStageResponse"];
export type SetupCatalogActionResult = components["schemas"]["SetupCatalogActionResult"];
export type SetupCatalogStageRequest = components["schemas"]["SetupCatalogRequest"];
export type SetupCatalogEditRequest = components["schemas"]["SetupCatalogEditRequest"];
export type SetupCatalogRecordPage = components["schemas"]["SetupCatalogRecordPage"];
export type SetupCatalogListedRecord = components["schemas"]["SetupCatalogListedRecord"];
export type SetupMasterKind = components["schemas"]["SetupMasterEditRequest"]["kind"];
export type SetupMasterRecord = components["schemas"]["SetupImportMasterRecord"];
export type SetupMasterListedRecord = components["schemas"]["SetupMasterListedRecord"];
export type SetupMasterRecordPage = components["schemas"]["SetupMasterRecordPage"];
export type SetupMasterEditRequest = components["schemas"]["SetupMasterEditRequest"];
export type SetupMasterStageResponse = components["schemas"]["SetupImportPreview"];
export type SetupImportHistoryItem = components["schemas"]["ImportHistoryItem"];
export type SetupImportDetail = components["schemas"]["SetupImportDetail"];
export type SetupImportActionResult = components["schemas"]["ImportResult"];
export type ReviewedDieDefault = components["schemas"]["ReviewedDieDefault"];
export type ReviewedDieLineSettings = components["schemas"]["ReviewedDieLineSettings"];
export type DieDefaultHistoryItem = components["schemas"]["DieDefaultHistoryItem"];
export type DieDefaultSaveRequest = components["schemas"]["DieDefaultSaveRequest"];
export type DieDefaultSaveResult = components["schemas"]["DieDefaultSaveResult"];
export type ReviewedDieDefaults = { defaults: ReviewedDieDefault[]; history: DieDefaultHistoryItem[] };
export type SourceWorkbookFamily = components["schemas"]["SourceWorkbookPreviewRequest"]["family"];
export type SourceWorkbookPreview = components["schemas"]["SourceWorkbookPreviewResponse"];
export type SourceImportSummary = components["schemas"]["SourceImportSummary"];
export type CombinedSetupReviewRequest = components["schemas"]["CombinedSetupReviewRequest"];
export type CombinedSetupReviewSummary = components["schemas"]["CombinedSetupReviewSummary"];
export type CombinedSetupReview = components["schemas"]["CombinedSetupReview"];
export type Warehouse = components["schemas"]["Warehouse"];
export type InventoryProduct = components["schemas"]["InventoryProduct"];
export type StockItem = components["schemas"]["StockItem"];
export type InventoryMovement = components["schemas"]["InventoryMovement"];
export type OpeningCountSummary = components["schemas"]["OpeningCountSummary"];
export type OpeningCountRecord = components["schemas"]["OpeningCountRecord"];
export type OpeningCount = components["schemas"]["OpeningCount"];
export type OpeningCountResult = components["schemas"]["OpeningCountResult"];
export type CreateWarehouseRequest = components["schemas"]["CreateWarehouseRequest"];
export type SetProductionWarehouseRequest = components["schemas"]["SetProductionWarehouseRequest"];
export type OpeningCountRequest = components["schemas"]["OpeningCountRequest"];
export type InventoryMovementRequest = components["schemas"]["InventoryMovementRequest"];
export type InventoryTransferRequest = components["schemas"]["InventoryTransferRequest"];
export type WarehouseGuidance = components["schemas"]["WarehouseGuidance"];
export type CycleCountSchedule = components["schemas"]["CycleCountSchedule"];
export type MarkCycleCountedRequest = components["schemas"]["MarkCycleCountedRequest"];
export type SaveCycleCountScheduleRequest = components["schemas"]["SaveCycleCountScheduleRequest"];
export type SaveWarehouseGuidanceSettingsRequest = components["schemas"]["SaveWarehouseGuidanceSettingsRequest"];
export type FreezerSurplusLedger = components["schemas"]["FreezerSurplusLedger"];
export type FreezerSurplusLot = components["schemas"]["FreezerSurplusLot"];
export type FreezerSurplusEvent = components["schemas"]["FreezerSurplusEvent"];
export type ConfirmFreezerSurplusRequest = components["schemas"]["ConfirmFreezerSurplusRequest"];
export type AllocateFreezerSurplusRequest = components["schemas"]["AllocateFreezerSurplusRequest"];
export type AdjustFreezerSurplusRequest = components["schemas"]["AdjustFreezerSurplusRequest"];
export type InventoryMovementPage = { movements: InventoryMovement[]; nextCursor: { occurredAt: string; id: string } | null };
export type ScheduleCommandResult = {
  schedule: ProductionSchedule;
  replayed: boolean;
  conflict: boolean;
};
export type SubstitutionCommandResult = {
  overlay: SubstitutionOverlay;
  replayed: boolean;
  conflict: boolean;
};

export class ApiError extends Error {
  public readonly code?: string;
  public readonly details: Readonly<Record<string, unknown>>;
  public readonly retryAfterSeconds?: number;

  constructor(
    message: string,
    public readonly status: number,
    details: Record<string, unknown> = {},
    retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = "ApiError";
    this.code = typeof details.code === "string" ? details.code : undefined;
    this.details = Object.freeze({ ...details });
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

function csrfToken(): string | undefined {
  const entry = document.cookie.split("; ").find((value) => value.startsWith("v3_csrf="));
  return entry ? decodeURIComponent(entry.slice("v3_csrf=".length)) : undefined;
}

function mutationHeaders(): { "X-CSRF-Token": string } {
  return { "X-CSRF-Token": csrfToken() ?? "" };
}

async function unwrap<T>(result: { data?: T; error?: unknown; response: Response }): Promise<T> {
  if (result.data !== undefined && result.response.ok) return result.data;
  const error = result.error as Record<string, unknown> | undefined;
  const message = typeof error?.error === "string" ? error.error : `Request failed (${result.response.status}).`;
  const details = Object.fromEntries(Object.entries(error ?? {}).filter(([key]) => key !== "error"));
  const retryAfterHeader = result.response.headers.get("retry-after");
  const parsedRetryAfter = retryAfterHeader === null ? Number.NaN : Number(retryAfterHeader);
  const retryAfterSeconds = Number.isFinite(parsedRetryAfter) && parsedRetryAfter >= 0
    ? parsedRetryAfter
    : undefined;
  throw new ApiError(message, result.response.status, details, retryAfterSeconds);
}

export function isQcTarget(value: unknown): value is QcTarget {
  if (!object(value) || typeof value.targetKey !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,119}$/u.test(value.targetKey)
    || !["weight", "brix"].includes(String(value.kind)) || !["g", "kg", "oz", "lb", "brix"].includes(String(value.unit))
    || typeof value.active !== "boolean" || !Number.isSafeInteger(value.revision) || Number(value.revision) < 1
    || !UUID.test(String(value.updatedBy)) || !isTimestamp(value.updatedAt)) return false;
  return [value.minimum, value.maximum].every((bound) => bound === null
    || (typeof bound === "string" && /^(0|[1-9][0-9]{0,11})(\.[0-9]{1,6})?$/u.test(bound)))
    && (value.minimum !== null || value.maximum !== null);
}

const QC_COMPONENT_KEY = /^(recipe:(0|[1-9][0-9]{0,5}):ingredient:(0|[1-9][0-9]{0,5})|packaging:(0|[1-9][0-9]{0,5}))$/u;
const QC_HIGH_WATER_MARK = /^(0|[1-9][0-9]{0,15})$/u;
const QC_FIXED_ALLERGENS = new Set(["milk", "eggs", "fish", "crustacean shellfish", "tree nuts", "peanuts", "wheat", "soybeans", "sesame"]);

function sameKeys(value: Record<string, unknown>, keys: string[]): boolean {
  const actual = Object.keys(value).sort();
  const expected = [...keys].sort();
  return actual.length === expected.length && actual.every((key, index) => key === expected[index]);
}

function nullableQcText(value: unknown, maximum = 200): boolean {
  return value === null || (typeof value === "string" && value.length <= maximum
    && !/[\u0000-\u001f\u007f]/u.test(value));
}

function isQcHighWaterMark(value: unknown): value is string {
  return typeof value === "string" && QC_HIGH_WATER_MARK.test(value) && BigInt(value) <= 9007199254740991n;
}

function isQcComponent(value: unknown): boolean {
  return object(value) && sameKeys(value, ["componentKey", "componentType", "recipeCode", "recipeName", "stationKey",
    "productId", "productCode", "productName", "quantity", "unit"])
    && typeof value.componentKey === "string" && QC_COMPONENT_KEY.test(value.componentKey)
    && ["ingredient", "packaging"].includes(String(value.componentType))
    && nullableQcText(value.recipeCode) && nullableQcText(value.recipeName) && nullableQcText(value.stationKey, 100)
    && (value.productId === null || UUID.test(String(value.productId))) && nullableQcText(value.productCode, 80)
    && typeof value.productName === "string" && value.productName.length > 0 && value.productName.length <= 200
    && !/[\u0000-\u001f\u007f]/u.test(value.productName) && nullableQcText(value.quantity, 40) && nullableQcText(value.unit, 40)
    && (value.componentType === "ingredient" ? value.componentKey.startsWith("recipe:") : value.componentKey.startsWith("packaging:"));
}

function isQcComponentSnapshot(value: unknown): boolean {
  return object(value) && sameKeys(value, ["productionDate", "source", "overlayRevision", "planCode", "planName"])
    && typeof value.productionDate === "string" && /^\d{4}-\d{2}-\d{2}$/u.test(value.productionDate)
    && ["effective-plan", "completed-run"].includes(String(value.source))
    && Number.isSafeInteger(value.overlayRevision) && Number(value.overlayRevision) >= 0
    && nullableQcText(value.planCode) && nullableQcText(value.planName);
}

function isQcAllergenMapping(value: unknown): boolean {
  if (!object(value) || !sameKeys(value, ["componentKey", "productCode", "status", "allergens"])
    || typeof value.componentKey !== "string" || !QC_COMPONENT_KEY.test(value.componentKey)
    || !nullableQcText(value.productCode, 80)
    || !["reviewed", "reviewed-empty", "unreviewed", "unavailable", "invalid-mapping"].includes(String(value.status))
    || !Array.isArray(value.allergens) || value.allergens.some((item) => typeof item !== "string" || !QC_FIXED_ALLERGENS.has(item))
    || new Set(value.allergens).size !== value.allergens.length) return false;
  if (value.status === "reviewed") return typeof value.productCode === "string" && value.allergens.length > 0;
  if (value.status === "reviewed-empty") return typeof value.productCode === "string" && value.allergens.length === 0;
  return value.allergens.length === 0;
}

function isQcSignOff(value: unknown): boolean {
  return value === null || (object(value) && sameKeys(value, ["recordId", "actorId", "highWaterMark", "signedAt"])
    && UUID.test(String(value.recordId)) && UUID.test(String(value.actorId))
    && isQcHighWaterMark(value.highWaterMark) && isTimestamp(value.signedAt));
}

function isNormalizedQcLiteral(value: unknown, maximum: number): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= maximum
    && !/[\u0000-\u001f\u007f]/u.test(value) && value === value.normalize("NFC").trim();
}

export function isQcReferenceVersion(value: unknown): value is QcReferenceVersion {
  return object(value) && sameKeys(value, ["referenceId", "kind", "subject", "text", "revision", "status", "updatedBy", "updatedAt"])
    && UUID.test(String(value.referenceId)) && ["label", "date-code"].includes(String(value.kind))
    && isNormalizedQcLiteral(value.subject, 160) && isNormalizedQcLiteral(value.text, 1000)
    && Number.isSafeInteger(value.revision) && Number(value.revision) >= 1
    && ["active", "withdrawn"].includes(String(value.status))
    && UUID.test(String(value.updatedBy)) && isTimestamp(value.updatedAt);
}

export function isQcReference(value: unknown): value is QcReference {
  if (!object(value) || !sameKeys(value, ["referenceId", "kind", "subject", "text", "revision", "status",
    "updatedBy", "updatedAt", "createdBy", "createdAt", "versions"])
    || !UUID.test(String(value.createdBy)) || !isTimestamp(value.createdAt)
    || !isTimestamp(value.updatedAt) || String(value.createdAt) > String(value.updatedAt)
    || !Array.isArray(value.versions) || value.versions.length < 1 || !value.versions.every(isQcReferenceVersion)) return false;
  const current = Object.fromEntries(["referenceId", "kind", "subject", "text", "revision", "status", "updatedBy", "updatedAt"]
    .map((key) => [key, value[key]]));
  if (!isQcReferenceVersion(current)) return false;
  const versions = value.versions as QcReferenceVersion[];
  return versions.every((version, index) => version.referenceId === value.referenceId
      && version.kind === value.kind && version.subject === value.subject
      && (index === 0 || version.revision < versions[index - 1]!.revision))
    && Object.entries(current).every(([key, currentValue]) => versions[0]![key as keyof QcReferenceVersion] === currentValue);
}

function isQcReferences(value: unknown): value is QcReferences {
  return object(value) && sameKeys(value, ["references", "nextCursor"])
    && Array.isArray(value.references) && value.references.length <= 50 && value.references.every(isQcReference)
    && (value.nextCursor === null || (typeof value.nextCursor === "string"
      && /^[A-Za-z0-9_-]+\.[0-9a-f-]{36}$/iu.test(value.nextCursor)));
}

function isQcPlanningDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/u.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function isQcPlanningReview(value: unknown): value is QcPlanningReview {
  return object(value) && sameKeys(value, ["revision", "state", "notes", "actorId", "reviewedAt"])
    && Number.isSafeInteger(value.revision) && Number(value.revision) >= 1
    && ["pending", "reviewed", "needs-attention"].includes(String(value.state))
    && typeof value.notes === "string" && value.notes.length <= 1000 && nullableQcText(value.notes, 1000)
    && UUID.test(String(value.actorId)) && isTimestamp(value.reviewedAt);
}

export function isQcPlanningItem(value: unknown): value is QcPlanningItem {
  if (!object(value) || !sameKeys(value, ["itemId", "position", "active", "sourceKind", "scheduleRunId", "recipeCode",
    "importId", "sourceLabel", "sourceCount", "notes", "currentReview", "reviews"])
    || !UUID.test(String(value.itemId)) || !Number.isSafeInteger(value.position) || Number(value.position) < 0
    || typeof value.active !== "boolean" || !["applied-recipe", "committed-import"].includes(String(value.sourceKind))
    || typeof value.sourceLabel !== "string" || value.sourceLabel.length < 1 || value.sourceLabel.length > 500
    || !nullableQcText(value.sourceLabel, 500) || typeof value.notes !== "string" || !nullableQcText(value.notes, 1000)
    || !Array.isArray(value.reviews) || !value.reviews.every(isQcPlanningReview)
    || !(value.reviews as QcPlanningReview[]).every((review, index, reviews) => index === 0
      || reviews[index - 1]!.revision > review.revision)
    || !(value.currentReview === null || isQcPlanningReview(value.currentReview))) return false;
  if (JSON.stringify(value.currentReview) !== JSON.stringify(value.reviews[0] ?? null)) return false;
  if (value.sourceKind === "applied-recipe") {
    return UUID.test(String(value.scheduleRunId)) && typeof value.recipeCode === "string"
      && /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/u.test(value.recipeCode)
      && value.importId === null && value.sourceCount === null;
  }
  return value.scheduleRunId === null && value.recipeCode === null && UUID.test(String(value.importId))
    && Number.isSafeInteger(value.sourceCount) && Number(value.sourceCount) >= 0 && Number(value.sourceCount) <= 2000;
}

export function isQcPlanningList(value: unknown): value is QcPlanningList {
  if (!object(value) || !sameKeys(value, ["listId", "productionDate", "kind", "revision", "notes", "createdBy",
    "createdAt", "updatedBy", "updatedAt", "items"]) || !UUID.test(String(value.listId))
    || !isQcPlanningDate(value.productionDate) || !["label", "date-code"].includes(String(value.kind))
    || !Number.isSafeInteger(value.revision) || Number(value.revision) < 1
    || typeof value.notes !== "string" || !nullableQcText(value.notes, 1000)
    || !UUID.test(String(value.createdBy)) || !isTimestamp(value.createdAt)
    || !UUID.test(String(value.updatedBy)) || !isTimestamp(value.updatedAt)
    || !Array.isArray(value.items) || !value.items.every(isQcPlanningItem)) return false;
  const items = value.items as QcPlanningItem[];
  return new Set(items.map((item) => item.itemId)).size === items.length
    && items.filter((item) => item.active).every((item, index) => item.position === index);
}

export function isQcPlanning(value: unknown): value is QcPlanning {
  if (!object(value) || !sameKeys(value, ["productionDate", "schedule", "committedImports", "lists"])
    || !isQcPlanningDate(value.productionDate) || !object(value.schedule)
    || !sameKeys(value.schedule, ["revision", "runs"]) || !Number.isSafeInteger(value.schedule.revision)
    || Number(value.schedule.revision) < 0 || !Array.isArray(value.schedule.runs) || value.schedule.runs.length > 100
    || !Array.isArray(value.committedImports) || !Array.isArray(value.lists)) return false;
  if (!value.schedule.runs.every((run) => object(run) && sameKeys(run,
    ["runId", "productCode", "productionSetupCode", "targetCases", "recipes"])
    && UUID.test(String(run.runId)) && typeof run.productCode === "string"
    && /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/u.test(run.productCode)
    && typeof run.productionSetupCode === "string" && /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/u.test(run.productionSetupCode)
    && Number.isSafeInteger(run.targetCases) && Number(run.targetCases) >= 1 && Number(run.targetCases) <= 1_000_000
    && Array.isArray(run.recipes) && run.recipes.length <= 20
    && run.recipes.every((recipe) => object(recipe) && sameKeys(recipe, ["code", "name"])
      && typeof recipe.code === "string" && /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/u.test(recipe.code)
      && typeof recipe.name === "string" && recipe.name.length >= 1 && recipe.name.length <= 200))) return false;
  if (!value.committedImports.every((item) => object(item) && sameKeys(item,
    ["importId", "fileName", "rowCount", "status", "createdAt"])
    && UUID.test(String(item.importId)) && typeof item.fileName === "string" && item.fileName.length <= 500
    && Number.isSafeInteger(item.rowCount) && Number(item.rowCount) >= 0 && Number(item.rowCount) <= 2000
    && ["staged", "applied", "undone"].includes(String(item.status)) && isTimestamp(item.createdAt))) return false;
  return value.lists.every((list) => isQcPlanningList(list) && list.productionDate === value.productionDate);
}

function isQcPlanningReviewItems(value: unknown): value is QcPlanningReviewItems {
  return object(value) && sameKeys(value, ["productionDate", "items"]) && isQcPlanningDate(value.productionDate)
    && Array.isArray(value.items) && value.items.every((item) => {
      if (!object(item) || !sameKeys(item, ["itemId", "position", "active", "sourceKind", "scheduleRunId", "recipeCode",
        "importId", "sourceLabel", "sourceCount", "notes", "currentReview", "reviews", "listId", "productionDate",
        "kind", "listRevision"])) return false;
      const { listId, productionDate, kind, listRevision, ...planningItem } = item;
      return UUID.test(String(listId)) && productionDate === value.productionDate
        && ["label", "date-code"].includes(String(kind)) && Number.isSafeInteger(listRevision)
        && Number(listRevision) >= 1 && isQcPlanningItem(planningItem);
    });
}

function validQcLiteralEvaluation(record: Record<string, unknown>, details: Record<string, unknown>): boolean {
  if (!sameKeys(details, ["subject", "observedText", "referenceId", "expectedReferenceRevision", "notes",
    "comparison", "reference", "outcome", "notEvaluatedReason"])
    || details.comparison !== "literal-nfc-trim" || !isNormalizedQcLiteral(details.subject, 160)
    || !isNormalizedQcLiteral(details.observedText, 1000) || typeof details.notes !== "string"
    || details.notes !== details.notes.trim() || details.notes.length > 1000
    || !(details.referenceId === null || UUID.test(String(details.referenceId)))
    || !(details.expectedReferenceRevision === null || (Number.isSafeInteger(details.expectedReferenceRevision)
      && Number(details.expectedReferenceRevision) >= 1))
    || !(details.reference === null || isQcReferenceVersion(details.reference))) return false;
  const expectedKind = record.kind === "label-check" ? "label" : "date-code";
  let outcome: "pass" | "fail" | "not-evaluated";
  let reason: string | null = null;
  if (details.reference === null) {
    outcome = "not-evaluated";
    if (!["missing", "ambiguous", "withdrawn"].includes(String(details.notEvaluatedReason))) return false;
    reason = String(details.notEvaluatedReason);
  } else {
    const reference = details.reference;
    if (details.referenceId !== null && reference.referenceId !== details.referenceId) return false;
    if (reference.kind !== expectedKind || reference.subject !== details.subject) {
      outcome = "not-evaluated"; reason = "inapplicable";
    } else if (reference.status === "withdrawn") {
      outcome = "not-evaluated"; reason = "withdrawn";
    } else if (details.expectedReferenceRevision !== null
      && reference.revision !== details.expectedReferenceRevision) {
      outcome = "not-evaluated"; reason = "stale";
    } else {
      outcome = reference.text === details.observedText ? "pass" : "fail";
    }
  }
  return details.outcome === outcome && details.notEvaluatedReason === reason;
}

function isQcRecord(value: unknown): value is QcRunRecord {
  if (!object(value) || !UUID.test(String(value.recordId)) || !/^[1-9][0-9]*$/u.test(String(value.sequence))
    || !UUID.test(String(value.runId)) || !UUID.test(String(value.actorId))
    || !(value.relatedRecordId === null || UUID.test(String(value.relatedRecordId)))
    || !isTimestamp(value.recordedAt) || !object(value.details)) return false;
  const details = value.details;
  if (value.kind === "lot") {
    return value.relatedRecordId === null && typeof details.productCode === "string"
      && typeof details.lotNumber === "string" && typeof details.notes === "string";
  }
  if (value.kind === "component-check") {
    return value.relatedRecordId === null && sameKeys(details, ["componentKey", "presence", "notes", "component", "componentSnapshot"])
      && typeof details.componentKey === "string" && QC_COMPONENT_KEY.test(details.componentKey)
      && ["present", "absent", "unknown"].includes(String(details.presence)) && typeof details.notes === "string"
      && isQcComponent(details.component) && isQcComponentSnapshot(details.componentSnapshot)
      && (details.component as Record<string, unknown>).componentKey === details.componentKey;
  }
  if (value.kind === "allergen-review") {
    return value.relatedRecordId === null && sameKeys(details, ["componentKey", "stagingStatus", "notes", "component", "componentSnapshot", "allergenMapping"])
      && typeof details.componentKey === "string" && details.componentKey.startsWith("recipe:") && QC_COMPONENT_KEY.test(details.componentKey)
      && ["staged", "not-staged", "unknown"].includes(String(details.stagingStatus)) && typeof details.notes === "string"
      && isQcComponent(details.component) && (details.component as Record<string, unknown>).componentType === "ingredient"
      && (details.component as Record<string, unknown>).componentKey === details.componentKey
      && isQcComponentSnapshot(details.componentSnapshot) && isQcAllergenMapping(details.allergenMapping)
      && (details.allergenMapping as Record<string, unknown>).componentKey === details.componentKey;
  }
  if (value.kind === "cleaning") {
    return value.relatedRecordId === null && sameKeys(details, ["area", "status", "notes"])
      && typeof details.area === "string" && details.area.trim().length > 0 && details.area.length <= 120
      && ["cleaned", "not-cleaned", "unknown"].includes(String(details.status)) && typeof details.notes === "string";
  }
  if (value.kind === "cleaning-verification") {
    return typeof value.relatedRecordId === "string" && UUID.test(value.relatedRecordId)
      && sameKeys(details, ["status", "notes"]) && ["verified", "not-verified"].includes(String(details.status))
      && typeof details.notes === "string";
  }
  if (value.kind === "sign-off") {
    return value.relatedRecordId === null && sameKeys(details, ["highWaterMark"]) && isQcHighWaterMark(details.highWaterMark);
  }
  if (value.kind === "label-check" || value.kind === "date-code-check") {
    return value.relatedRecordId === null && validQcLiteralEvaluation(value, details);
  }
  if (value.relatedRecordId !== null || !["weight-check", "brix-check"].includes(String(value.kind))
    || typeof details.value !== "string" || typeof details.unit !== "string"
    || !(details.targetKey === null || typeof details.targetKey === "string")
    || typeof details.notes !== "string" || !(details.target === null || isQcTarget(details.target))
    || !["pass", "fail", "not-evaluated"].includes(String(details.outcome))
    || !(details.notEvaluatedReason === null || ["no-reviewed-target", "target-unavailable", "target-kind-mismatch",
      "target-inactive", "unit-mismatch"].includes(String(details.notEvaluatedReason)))) return false;
  if (details.target !== null && details.targetKey !== details.target.targetKey) return false;
  return value.kind === "weight-check"
    ? ["pre-run", "30-minute"].includes(String(details.phase)) && ["g", "kg", "oz", "lb"].includes(String(details.unit))
    : details.phase === null && details.unit === "brix";
}

export function isQcDashboard(value: unknown, runId: string): value is QcDashboard {
  if (!object(value) || !object(value.run) || value.run.id !== runId
    || !isQcHighWaterMark(value.highWaterMark) || !Array.isArray(value.records) || !value.records.every(isQcRecord)
    || !Array.isArray(value.components) || !value.components.every(isQcComponent)
    || !isQcComponentSnapshot(value.componentSnapshot)
    || !Array.isArray(value.allergenMappings) || !isQcSignOff(value.signOff)
    || typeof value.newEvidenceSinceSignOff !== "boolean") return false;
  const components: unknown[] = value.components;
  if (value.allergenMappings.length !== components.length
    || !value.allergenMappings.every((mapping, index) => isQcAllergenMapping(mapping)
      && (mapping as Record<string, unknown>).componentKey === (components[index] as Record<string, unknown>).componentKey)) return false;
  const records: QcRunRecord[] = value.records;
  if (!records.every((record, index) => record.runId === runId
    && (index === 0 || BigInt(record.sequence) > BigInt(records[index - 1]!.sequence)))
    || value.highWaterMark !== (records.at(-1)?.sequence ?? "0")) return false;
  if (value.signOff === null) return value.newEvidenceSinceSignOff === false;
  const signOff = value.signOff as Record<string, unknown>;
  const signedRecord = records.find((record) => record.recordId === signOff.recordId);
  const expectedStale = records.some((record) => record.kind !== "sign-off"
    && BigInt(record.sequence) > BigInt(String(signOff.highWaterMark)));
  return signedRecord?.kind === "sign-off" && signedRecord.actorId === signOff.actorId
    && signedRecord.details.highWaterMark === signOff.highWaterMark && signedRecord.recordedAt === signOff.signedAt
    && value.newEvidenceSinceSignOff === expectedStale;
}

function confirmQcRecord(value: unknown, runId: string, expectedKind?: QcRunRecord["kind"]): QcRecordResult {
  if (!object(value) || value.outcome !== "accepted" || typeof value.replayed !== "boolean"
    || !isQcRecord(value.record) || (expectedKind !== undefined && value.record.kind !== expectedKind)
    || !isQcDashboard(value, runId)) {
    throw new ApiError("The server did not confirm the QC record. Retry the same request.", 502);
  }
  const confirmed = value as QcDashboard & { record: QcRunRecord };
  if (!confirmed.records.some((record) => JSON.stringify(record) === JSON.stringify(confirmed.record))) {
    throw new ApiError("The server did not confirm the QC record. Retry the same request.", 502);
  }
  return value as QcRecordResult;
}

export async function getQcRunDashboard(runId: string): Promise<QcDashboard> {
  const result: unknown = await unwrap(await client.GET("/api/v3/qc/runs/{runId}", {
    params: { path: { runId } },
  }));
  if (!isQcDashboard(result, runId)) throw new ApiError("The QC dashboard was incomplete. Refresh and retry.", 502);
  return result;
}

export async function getQcTargets(): Promise<QcTarget[]> {
  const result = await unwrap(await client.GET("/api/v3/qc/targets"));
  if (!Array.isArray(result.targets) || !result.targets.every(isQcTarget)) {
    throw new ApiError("The QC targets were incomplete. Refresh and retry.", 502);
  }
  return result.targets;
}

export async function getQcReferences(cursor: string | null = null): Promise<QcReferences> {
  const result: unknown = await unwrap(await client.GET("/api/v3/qc/references", {
    params: { query: { cursor: cursor ?? undefined } },
  }));
  if (!isQcReferences(result)) throw new ApiError("The QC references were incomplete. Refresh and retry.", 502);
  return result;
}

function confirmQcReferenceMutation(value: unknown, referenceId: string, expectedRevision: number,
  status?: "active" | "withdrawn"): QcReferenceMutationOutcome {
  if (!object(value) || typeof value.replayed !== "boolean"
    || !isQcReferences({ references: value.references, nextCursor: value.nextCursor })) {
    throw new ApiError("The server did not confirm the QC reference. Retry the same request.", 502);
  }
  if (value.outcome === "conflict") {
    if (value.replayed !== false || !sameKeys(value, ["outcome", "replayed", "references", "nextCursor"])) {
      throw new ApiError("The server did not confirm the QC reference conflict. Refresh and review it.", 502);
    }
    return { ...(value as unknown as components["schemas"]["QcReferenceMutationConflict"]), conflict: true };
  }
  if (value.outcome !== "accepted" || !sameKeys(value, ["outcome", "replayed", "reference", "references", "nextCursor"])
    || !isQcReference(value.reference) || value.reference.referenceId !== referenceId.toLowerCase()
    || value.reference.revision !== expectedRevision + 1 || (status !== undefined && value.reference.status !== status)) {
    throw new ApiError("The server did not confirm the QC reference. Retry the same request.", 502);
  }
  return { ...(value as unknown as components["schemas"]["QcReferenceMutationAccepted"]), conflict: false };
}

export async function publishQcReference(request: QcReferencePublishRequest): Promise<QcReferenceMutationOutcome> {
  const result = await client.POST("/api/v3/qc/references", {
    params: { header: mutationHeaders() }, body: request,
  });
  const value: unknown = result.response.status === 409 ? result.error : await unwrap(result);
  return confirmQcReferenceMutation(value, request.referenceId, request.expectedRevision);
}

export async function setQcReferenceStatus(referenceId: string,
  request: QcReferenceStatusRequest): Promise<QcReferenceMutationOutcome> {
  const result = await client.POST("/api/v3/qc/references/{referenceId}/status", {
    params: { path: { referenceId }, header: mutationHeaders() }, body: request,
  });
  const value: unknown = result.response.status === 409 ? result.error : await unwrap(result);
  return confirmQcReferenceMutation(value, referenceId, request.expectedRevision, request.status);
}

export async function getQcPlanning(productionDate: string): Promise<QcPlanning> {
  const result: unknown = await unwrap(await client.GET("/api/v3/qc/planning", {
    params: { query: { productionDate } },
  }));
  if (!isQcPlanning(result) || result.productionDate !== productionDate) {
    throw new ApiError("The QC planning sources were incomplete. Refresh and retry.", 502);
  }
  return result;
}

export async function listQcPlanningReview(filters: {
  productionDate: string;
  kind?: "label" | "date-code";
  state?: QcPlanningReviewState;
  query?: string;
}): Promise<QcPlanningReviewItems> {
  const result: unknown = await unwrap(await client.GET("/api/v3/qc/planning/review", {
    params: { query: filters },
  }));
  if (!isQcPlanningReviewItems(result) || result.productionDate !== filters.productionDate) {
    throw new ApiError("The QC planning review was incomplete. Refresh and retry.", 502);
  }
  return result;
}

function confirmQcPlanningMutation(value: unknown, listId: string, expectedRevision: number,
  review?: { itemId: string; state: QcPlanningReviewState; notes: string }): QcPlanningMutationOutcome {
  if (!object(value) || !sameKeys(value, ["outcome", "replayed", "list"])
    || typeof value.replayed !== "boolean" || !(value.list === null || isQcPlanningList(value.list))) {
    throw new ApiError("The server did not confirm the QC planning change. Retry the same request.", 502);
  }
  if (value.outcome === "conflict") {
    if (value.replayed !== false) {
      throw new ApiError("The server did not confirm the QC planning conflict. Refresh and review it.", 502);
    }
    return { ...(value as unknown as components["schemas"]["QcPlanningMutationConflict"]), conflict: true };
  }
  if (value.outcome !== "accepted" || value.list === null
    || value.list.listId !== listId.toLowerCase() || value.list.revision !== expectedRevision + 1) {
    throw new ApiError("The server did not confirm the QC planning change. Retry the same request.", 502);
  }
  if (review) {
    const item = value.list.items.find((candidate) => candidate.itemId === review.itemId.toLowerCase() && candidate.active);
    if (!item || item.currentReview?.state !== review.state || item.currentReview.notes !== review.notes) {
      throw new ApiError("The server did not confirm the QC planning review. Retry the same request.", 502);
    }
  }
  return { ...(value as unknown as components["schemas"]["QcPlanningMutationAccepted"]), conflict: false };
}

export async function saveQcPlanningList(request: QcPlanningListSaveRequest): Promise<QcPlanningMutationOutcome> {
  const result = await client.POST("/api/v3/qc/planning", {
    params: { header: mutationHeaders() }, body: request,
  });
  const possibleConflict: unknown = result.error;
  const value: unknown = result.response.status === 409 && object(possibleConflict) && possibleConflict.outcome === "conflict"
    ? possibleConflict : await unwrap(result);
  return confirmQcPlanningMutation(value, request.listId, request.expectedRevision);
}

export async function reviewQcPlanningItem(request: QcPlanningReviewRequest): Promise<QcPlanningMutationOutcome> {
  const result = await client.POST("/api/v3/qc/planning/review", {
    params: { header: mutationHeaders() }, body: request,
  });
  const possibleConflict: unknown = result.error;
  const value: unknown = result.response.status === 409 && object(possibleConflict) && possibleConflict.outcome === "conflict"
    ? possibleConflict : await unwrap(result);
  return confirmQcPlanningMutation(value, request.listId, request.expectedRevision, {
    itemId: request.itemId, state: request.details.state, notes: request.details.notes,
  });
}

export async function recordQcLabelCheck(request: QcLabelCheckRequest): Promise<QcRecordResult> {
  const result = await unwrap(await client.POST("/api/v3/qc/label-checks", {
    params: { header: mutationHeaders() }, body: request,
  }));
  return confirmQcRecord(result, request.runId, "label-check");
}

export async function recordQcDateCodeCheck(request: QcDateCodeCheckRequest): Promise<QcRecordResult> {
  const result = await unwrap(await client.POST("/api/v3/qc/date-code-checks", {
    params: { header: mutationHeaders() }, body: request,
  }));
  return confirmQcRecord(result, request.runId, "date-code-check");
}

export async function recordQcLot(request: QcLotRequest): Promise<QcRecordResult> {
  const result = await unwrap(await client.POST("/api/v3/qc/lots", {
    params: { header: mutationHeaders() }, body: request,
  }));
  return confirmQcRecord(result, request.runId, "lot");
}

export async function recordQcWeightCheck(request: QcWeightCheckRequest): Promise<QcRecordResult> {
  const result = await unwrap(await client.POST("/api/v3/qc/weight-checks", {
    params: { header: mutationHeaders() }, body: request,
  }));
  return confirmQcRecord(result, request.runId, "weight-check");
}

export async function recordQcBrixCheck(request: QcBrixCheckRequest): Promise<QcRecordResult> {
  const result = await unwrap(await client.POST("/api/v3/qc/brix-checks", {
    params: { header: mutationHeaders() }, body: request,
  }));
  return confirmQcRecord(result, request.runId, "brix-check");
}

export async function recordQcComponentCheck(request: QcComponentCheckRequest): Promise<QcRecordResult> {
  const result = await unwrap(await client.POST("/api/v3/qc/component-checks", {
    params: { header: mutationHeaders() }, body: request,
  }));
  return confirmQcRecord(result, request.runId, "component-check");
}

export async function recordQcAllergenReview(request: QcAllergenReviewRequest): Promise<QcRecordResult> {
  const result = await unwrap(await client.POST("/api/v3/qc/allergen-reviews", {
    params: { header: mutationHeaders() }, body: request,
  }));
  return confirmQcRecord(result, request.runId, "allergen-review");
}

export async function recordQcCleaning(request: QcCleaningRequest): Promise<QcRecordResult> {
  const result = await unwrap(await client.POST("/api/v3/qc/cleaning-records", {
    params: { header: mutationHeaders() }, body: request,
  }));
  return confirmQcRecord(result, request.runId, "cleaning");
}

export async function verifyQcCleaning(
  recordId: string,
  request: QcCleaningVerificationRequest,
): Promise<QcRecordResult> {
  const result: unknown = await unwrap(await client.POST("/api/v3/qc/cleaning-records/{recordId}/verification", {
    params: { path: { recordId }, header: mutationHeaders() }, body: request,
  }));
  if (!object(result) || !object(result.run) || typeof result.run.id !== "string" || !UUID.test(result.run.id)) {
    throw new ApiError("The server did not confirm the cleaning verification. Retry the same request.", 502);
  }
  const confirmed = confirmQcRecord(result, result.run.id, "cleaning-verification");
  if (confirmed.record.relatedRecordId !== recordId.toLowerCase()) {
    throw new ApiError("The server did not confirm the cleaning verification. Retry the same request.", 502);
  }
  return confirmed;
}

export async function signOffQcRun(runId: string, request: QcSignOffRequest): Promise<QcSignOffOutcome> {
  const result = await client.POST("/api/v3/qc/runs/{runId}/sign-off", {
    params: { path: { runId }, header: mutationHeaders() }, body: request,
  });
  const possibleConflict: unknown = result.error;
  if (result.response.status === 409 && object(possibleConflict) && possibleConflict.outcome === "conflict"
    && possibleConflict.replayed === false && possibleConflict.expectedHighWaterMark === request.expectedHighWaterMark
    && isQcDashboard(possibleConflict, runId)) {
    return { ...(possibleConflict as QcSignOffConflict), conflict: true };
  }
  const accepted: unknown = await unwrap(result);
  const confirmed = confirmQcRecord(accepted, runId, "sign-off");
  if (confirmed.signOff?.recordId !== confirmed.record.recordId) {
    throw new ApiError("The server did not confirm the QC sign-off. Retry the same request.", 502);
  }
  return { ...confirmed, conflict: false };
}

export async function saveQcTarget(request: QcTargetSaveRequest): Promise<QcTargetSaveOutcome> {
  const result = await client.POST("/api/v3/qc/targets", {
    params: { header: mutationHeaders() }, body: request,
  });
  const possibleConflict: unknown = result.error;
  if (result.response.status === 409 && object(possibleConflict) && possibleConflict.outcome === "conflict"
    && Array.isArray(possibleConflict.targets) && possibleConflict.targets.every(isQcTarget)
    && typeof possibleConflict.replayed === "boolean") {
    return {
      outcome: "conflict", replayed: possibleConflict.replayed, targets: possibleConflict.targets, conflict: true,
    };
  }
  const accepted: unknown = await unwrap(result);
  if (!object(accepted) || accepted.outcome !== "accepted" || typeof accepted.replayed !== "boolean"
    || !isQcTarget(accepted.target) || !Array.isArray(accepted.targets) || !accepted.targets.every(isQcTarget)
    || accepted.target.targetKey !== request.targetKey
    || accepted.target.revision !== request.expectedRevision + 1) {
    throw new ApiError("The server did not confirm the QC target. Retry the same request.", 502);
  }
  return {
    outcome: "accepted", replayed: accepted.replayed, targets: accepted.targets,
    target: accepted.target, conflict: false,
  };
}

export async function getSession(): Promise<AuthSession | null> {
  const result = await client.GET("/api/v3/auth/session");
  if (result.response.status === 401) return null;
  return unwrap(result);
}

export async function signIn(username: string, password: string): Promise<AuthSession> {
  return unwrap(await client.POST("/api/v3/auth/sign-in", { body: { username, password } }));
}

export async function getBootstrapStatus(): Promise<boolean> {
  const result = await unwrap(await client.GET("/api/v3/auth/bootstrap-status"));
  return result.available;
}

export async function bootstrapManager(
  username: string,
  password: string,
  bootstrapCode: string,
): Promise<AuthSession> {
  return unwrap(await client.POST("/api/v3/auth/bootstrap", {
    body: { username, password, bootstrapCode },
  }));
}

export async function signOut(): Promise<void> {
  runsListCaches.clear();
  const result = await client.POST("/api/v3/auth/sign-out", { params: { header: mutationHeaders() } });
  if (!result.response.ok) throw new ApiError("Sign-out could not be confirmed.", result.response.status);
}

const runsListCaches = new Map<string, { etag: string; runs: Run[] }>();
const runsListNotModifiedStreaks = new Map<string, number>();

export type RunListScope = "all" | "active";

export function runsListPollDelayMs(scope: RunListScope = "all"): number {
  return nextRunsListPollDelayMs(runsListNotModifiedStreaks.get(scope) ?? 0);
}

export function resetRunsListPollBackoff(scope: RunListScope = "all"): void {
  runsListNotModifiedStreaks.set(scope, 0);
}

export async function listRuns(limit = 50, options?: { scope?: RunListScope }): Promise<Run[]> {
  const scope = options?.scope ?? "all";
  let cache = runsListCaches.get(scope);
  const headers: { "If-None-Match"?: string } = {};
  if (cache) headers["If-None-Match"] = cache.etag;
  const result = await client.GET("/api/v3/runs", { params: { query: { limit, scope }, header: headers } });
  if (result.response.status === 304) {
    runsListNotModifiedStreaks.set(scope, (runsListNotModifiedStreaks.get(scope) ?? 0) + 1);
    if (cache) return cache.runs;
    throw new ApiError("Run list could not be confirmed.", 304);
  }
  const data = await unwrap(result);
  runsListNotModifiedStreaks.set(scope, 0);
  const etag = result.response.headers.get("etag");
  if (typeof etag === "string" && etag.length > 0) runsListCaches.set(scope, { etag, runs: data.runs });
  return data.runs;
}

export type OperationalSnapshot = components["schemas"]["OperationalSnapshot"];

const operationalCaches = new Map<string, { etag: string; snapshot: OperationalSnapshot }>();
const operationalNotModifiedStreaks = new Map<string, number>();

export function operationalPollDelayMs(runId: string): number {
  return nextOperationalPollDelayMs(operationalNotModifiedStreaks.get(runId) ?? 0);
}

export function resetOperationalPollBackoff(runId: string): void {
  operationalNotModifiedStreaks.set(runId, 0);
}

export function invalidateOperationalSnapshot(runId: string): void {
  operationalCaches.delete(runId);
  resetOperationalPollBackoff(runId);
}

/**
 * Polls the server-owned operational read for one run. Matching revisions
 * answer 304 and resolve to null (the caller keeps rendering its last
 * snapshot); fresh payloads carry the new ETag in the returned snapshot's
 * revision. The snapshot is complete on its own — clients render it, they
 * never recompute schedule/projection/view math.
 */
export async function getOperationalSnapshot(runId: string): Promise<OperationalSnapshot | null> {
  let cache = operationalCaches.get(runId);
  const headers: { "If-None-Match"?: string } = {};
  if (cache) headers["If-None-Match"] = cache.etag;
  const result = await client.GET("/api/v3/runs/{runId}/operational", {
    params: { path: { runId }, header: headers },
  });
  if (result.response.status === 304) {
    operationalNotModifiedStreaks.set(runId, (operationalNotModifiedStreaks.get(runId) ?? 0) + 1);
    if (cache) return null;
    throw new ApiError("Operational read could not be confirmed.", 304);
  }
  const data = await unwrap(result);
  operationalNotModifiedStreaks.set(runId, 0);
  const etag = result.response.headers.get("etag");
  if (typeof etag === "string" && etag.length > 0) operationalCaches.set(runId, { etag, snapshot: data });
  return data;
}

export async function listRunProducts(): Promise<RunProduct[]> {
  const result = await unwrap(await client.GET("/api/v3/runs/products"));
  return result.products;
}

export async function createRun(input: {
  requestId: string;
  productionDate: string;
  label: string;
  targetCases: number;
  productCode: string;
  productionSetupCode: string;
  dieSetup?: {
    dieTypeCode: string;
    expectedRevision: number;
    lineSettings: ReviewedDieLineSettings;
  };
}): Promise<Run> {
  const { requestId, productionDate, ...setupSnapshot } = input;
  const result = await unwrap(await client.POST("/api/v3/runs", {
    params: { header: mutationHeaders() },
    body: { requestId, productionDate, setupSnapshot },
  }));
  return result.run;
}

export async function applyRunCommand(run: Run, commandType: RunCommand, commandId: string): Promise<RunCommandResult> {
  const result = await client.POST("/api/v3/runs/{runId}/commands", {
    params: { path: { runId: run.id }, header: mutationHeaders() },
    body: { commandId, commandType, expectedRevision: run.revision },
  });
  if (result.response.status === 409) {
    const conflict = result.error as { currentRun?: Run } | undefined;
    if (conflict?.currentRun) return { run: conflict.currentRun, conflict: true };
  }
  const accepted = await unwrap(result);
  return { run: accepted.run, conflict: false };
}

export async function applyRunToTime(run: Run, runToTime: string, commandId: string): Promise<RunCommandResult> {
  const result = await client.POST("/api/v3/runs/{runId}/run-to-time", {
    params: { path: { runId: run.id }, header: mutationHeaders() },
    body: { commandId, expectedRevision: run.revision, runToTime },
  });
  if (result.response.status === 409) {
    const conflict = result.error as { currentRun?: Run } | undefined;
    if (conflict?.currentRun) return { run: conflict.currentRun, conflict: true };
  }
  const accepted = await unwrap(result);
  return { run: accepted.run, conflict: false };
}

export type RunLineTiming = Partial<{
  pressOvenMin: number;
  frontlineMin: number;
  postTunnelMin: number;
  freezerTime: number;
}>;

export async function applyLineTiming(run: Run, timing: RunLineTiming, commandId: string): Promise<RunCommandResult> {
  const result = await client.POST("/api/v3/runs/{runId}/line-timing", {
    params: { path: { runId: run.id }, header: mutationHeaders() },
    body: { commandId, expectedRevision: run.revision, timing },
  });
  if (result.response.status === 409) {
    const conflict = result.error as { currentRun?: Run } | undefined;
    if (conflict?.currentRun) return { run: conflict.currentRun, conflict: true };
  }
  const accepted = await unwrap(result);
  return { run: accepted.run, conflict: false };
}

export type RunOutcome = {
  actualCases: number | null;
  wasteLbs: number | null;
};

export async function applyRunOutcome(run: Run, outcome: RunOutcome, commandId: string): Promise<RunCommandResult> {
  const result = await client.POST("/api/v3/runs/{runId}/outcome", {
    params: { path: { runId: run.id }, header: mutationHeaders() },
    body: { commandId, expectedRevision: run.revision, actualCases: outcome.actualCases, wasteLbs: outcome.wasteLbs },
  });
  if (result.response.status === 409) {
    const conflict = result.error as { currentRun?: Run } | undefined;
    if (conflict?.currentRun) return { run: conflict.currentRun, conflict: true };
  }
  const accepted = await unwrap(result);
  return { run: accepted.run, conflict: false };
}

export async function applyRunOperation(
  run: Run,
  commandType: RunOperationType,
  details: RunOperationDetails,
  commandId: string,
): Promise<RunCommandResult> {
  const result = await client.POST("/api/v3/runs/{runId}/operations/commands", {
    params: { path: { runId: run.id }, header: mutationHeaders() },
    body: { commandId, commandType, expectedRevision: run.revision, details },
  });
  if (result.response.status === 409) {
    const conflict = result.error as { currentRun?: Run } | undefined;
    if (conflict?.currentRun) return { run: conflict.currentRun, conflict: true };
  }
  const accepted = await unwrap(result);
  return { run: accepted.run, conflict: false };
}

export async function getStopReasonSettings(): Promise<StopReasonSettings> {
  const result = await unwrap(await client.GET("/api/v3/operations/stop-reasons"));
  if (!result.settings || !Array.isArray(result.settings.reasons) || !Number.isSafeInteger(result.settings.revision)) {
    throw new ApiError("Stop reasons were incomplete. Refresh and retry.", 502);
  }
  return result.settings;
}

export async function saveStopReasonSettings(
  settings: StopReasonSettings,
  reasons: string[],
  commandId: string,
): Promise<{ settings: StopReasonSettings; conflict: boolean }> {
  const result = await client.POST("/api/v3/operations/stop-reasons", {
    params: { header: mutationHeaders() },
    body: { commandId, expectedRevision: settings.revision, reasons },
  });
  if (result.response.status === 409) {
    const conflict = result.error as { currentSettings?: StopReasonSettings } | undefined;
    if (conflict?.currentSettings) return { settings: conflict.currentSettings, conflict: true };
  }
  const accepted = await unwrap(result);
  if (accepted.outcome !== "accepted" || !accepted.settings) {
    throw new ApiError("The server did not confirm the stop reasons. Retry the same request.", 502);
  }
  return { settings: accepted.settings, conflict: false };
}

export async function applyStationCommand(
  run: Run,
  stationKey: StationKey,
  changes: Record<string, number>,
  commandId: string,
): Promise<RunCommandResult> {
  const result = await client.POST("/api/v3/runs/{runId}/stations/{stationKey}/commands", {
    params: { path: { runId: run.id, stationKey }, header: mutationHeaders() },
    body: { commandId, mode: "manual", expectedRevision: run.revision, changes },
  });
  if (result.response.status === 409) {
    const conflict = result.error as { currentRun?: Run } | undefined;
    if (conflict?.currentRun) return { run: conflict.currentRun, conflict: true };
  }
  const accepted = await unwrap(result);
  return { run: "run" in accepted ? accepted.run : accepted.currentRun, conflict: false };
}

export type FillMissingScan = components["schemas"]["FillMissingScan"];
export type FillMissingGap = components["schemas"]["FillMissingGap"];
export type FillMissingLearnedValue = components["schemas"]["FillMissingLearnedValue"];

export async function getRunFillMissing(runId: string): Promise<FillMissingScan> {
  const result = await client.GET("/api/v3/runs/{runId}/fill-missing", {
    params: { path: { runId } },
  });
  return unwrap(result);
}

export async function saveFillMissingValues(
  rows: { productCode: string; fieldKey: string; value: string }[],
): Promise<number> {
  const result = await client.POST("/api/v3/fill-missing-values", {
    params: { header: mutationHeaders() },
    body: { rows },
  });
  const data = await unwrap(result);
  return data.saved;
}

export async function getStaffDirectory(): Promise<StaffDirectory> {
  return unwrap(await client.GET("/api/v3/auth/staff"));
}

export async function createStaffAccount(input: {
  username: string;
  password: string;
  roleName: string;
  requestId: string;
}): Promise<StaffDirectory> {
  return unwrap(await client.POST("/api/v3/auth/staff", {
    params: { header: mutationHeaders() },
    body: input,
  }));
}

export async function updateStaffAccount(
  userId: string,
  change: {
    disabled?: boolean;
    roleName?: string;
    expectedRevision: number;
    requestId: string;
  },
): Promise<StaffDirectory> {
  return unwrap(await client.PATCH("/api/v3/auth/staff/{staffId}", {
    params: { path: { staffId: userId }, header: mutationHeaders() },
    body: change,
  }));
}

export async function getStaffInvitations(): Promise<StaffInvitation[]> {
  const result = await unwrap(await client.GET("/api/v3/auth/invitations"));
  return result.invitations;
}

export async function createStaffInvitation(input: {
  roleName: string;
  requestId: string;
}): Promise<StaffInvitationSecret> {
  return unwrap(await client.POST("/api/v3/auth/invitations", {
    params: { header: mutationHeaders() },
    body: input,
  }));
}

export async function revokeStaffInvitation(
  invitation: StaffInvitation,
  requestId: string,
): Promise<StaffInvitationMutation> {
  return unwrap(await client.POST("/api/v3/auth/invitations/{invitationId}/revoke", {
    params: { path: { invitationId: invitation.invitationId }, header: mutationHeaders() },
    body: { expectedRevision: invitation.revision, requestId },
  }));
}

export async function acceptStaffInvitation(input: {
  secret: string;
  username: string;
  password: string;
  requestId: string;
}): Promise<StaffInvitationAcceptance> {
  return unwrap(await client.POST("/api/v3/auth/invitations/accept", { body: input }));
}

export async function requestPasswordReset(
  username: string,
  requestId: string,
): Promise<{ outcome: "accepted" }> {
  return unwrap(await client.POST("/api/v3/auth/password-reset-requests", {
    body: { username, requestId },
  }));
}

export async function getPasswordResetRequests(signal?: AbortSignal): Promise<PasswordResetQueue> {
  return unwrap(await client.GET("/api/v3/auth/password-reset-requests", { signal }));
}

export async function approvePasswordReset(
  request: PasswordResetRequest,
  requestId: string,
): Promise<PasswordResetSecret> {
  return unwrap(await client.POST("/api/v3/auth/password-reset-requests/{requestId}/approve", {
    params: { path: { requestId: request.requestId }, header: mutationHeaders() },
    body: { expectedRevision: request.revision, requestId },
  }));
}

export async function declinePasswordReset(
  request: PasswordResetRequest,
  requestId: string,
): Promise<PasswordResetMutation> {
  return unwrap(await client.POST("/api/v3/auth/password-reset-requests/{requestId}/decline", {
    params: { path: { requestId: request.requestId }, header: mutationHeaders() },
    body: { expectedRevision: request.revision, requestId },
  }));
}

export async function reissuePasswordReset(
  request: PasswordResetRequest,
  requestId: string,
): Promise<PasswordResetSecret> {
  return unwrap(await client.POST("/api/v3/auth/password-reset-requests/{requestId}/reissue", {
    params: { path: { requestId: request.requestId }, header: mutationHeaders() },
    body: { expectedRevision: request.revision, requestId },
  }));
}

export async function completePasswordReset(input: {
  username: string;
  code: string;
  password: string;
  requestId: string;
}): Promise<{ outcome: "completed" }> {
  return unwrap(await client.POST("/api/v3/auth/password-reset", { body: input }));
}

export async function changeOwnPassword(input: {
  currentPassword: string;
  newPassword: string;
  requestId: string;
}): Promise<AuthSession> {
  return unwrap(await client.POST("/api/v3/auth/change-password", {
    params: { header: mutationHeaders() },
    body: input,
  }));
}

export async function revokeStaffSessions(
  staff: StaffAccount,
  requestId: string,
): Promise<StaffSessionRevocation> {
  return unwrap(await client.POST("/api/v3/auth/staff/{staffId}/revoke-sessions", {
    params: { path: { staffId: staff.userId }, header: mutationHeaders() },
    body: { expectedRevision: staff.revision, requestId },
  }));
}

function isProductionSchedule(value: unknown): value is ProductionSchedule {
  const candidate = value as Partial<ProductionSchedule> | undefined;
  return typeof candidate?.date === "string"
    && Number.isSafeInteger(candidate.revision)
    && candidate.timeZone === "America/Chicago"
    && typeof candidate.productionStartTime === "string"
    && Array.isArray(candidate.runs)
    && candidate.runs.every((run) => Array.isArray(run.readinessWarnings))
    && Array.isArray(candidate.breaks)
    && candidate.breaks.length === 3
    && isSubstitutionOverlay(candidate.substitutionOverlay, candidate.date);
}

function isScheduleCatalog(value: unknown): value is ScheduleCatalog {
  const candidate = value as Partial<ScheduleCatalog> | undefined;
  return Array.isArray(candidate?.products)
    && Array.isArray(candidate.templates)
    && typeof candidate.productionStartTime === "string"
    && candidate.timeZone === "America/Chicago";
}

export async function getScheduleCatalog(): Promise<ScheduleCatalog> {
  const catalog = await unwrap(await client.GET("/api/v3/schedules/catalog"));
  if (!isScheduleCatalog(catalog)) throw new ApiError("The schedule catalog was incomplete. Refresh and retry.", 502);
  return catalog;
}

export async function getProductionSchedule(date: string): Promise<ProductionSchedule> {
  const result = await unwrap(await client.GET("/api/v3/schedules", { params: { query: { date } } }));
  if (!isProductionSchedule(result.schedule) || result.schedule.date !== date) {
    throw new ApiError("The server returned an incomplete schedule. Refresh and retry.", 502);
  }
  return result.schedule;
}

export async function applyProductionScheduleCommand(
  request: ScheduleCommandRequest,
): Promise<ScheduleCommandResult> {
  const result = await client.POST("/api/v3/schedules/commands", {
    params: { header: mutationHeaders() },
    body: request,
  });
  if (result.response.status === 409) {
    const conflict = result.error as Partial<components["schemas"]["ProductionScheduleCommandResponse"]> | undefined;
    if (conflict?.outcome === "conflict" && isProductionSchedule(conflict.schedule)) {
      return { schedule: conflict.schedule, replayed: false, conflict: true };
    }
  }
  const accepted = await unwrap(result);
  if (accepted.outcome !== "accepted" || !isProductionSchedule(accepted.schedule)) {
    throw new ApiError("The server did not confirm the schedule change. Retry the same request.", 502);
  }
  return { schedule: accepted.schedule, replayed: accepted.replayed, conflict: false };
}

function isSubstitutionOverlay(value: unknown, productionDate?: string): value is SubstitutionOverlay {
  const candidate = value as Partial<SubstitutionOverlay> | undefined;
  return typeof candidate?.productionDate === "string"
    && (productionDate === undefined || candidate.productionDate === productionDate)
    && Number.isSafeInteger(candidate.revision) && Number(candidate.revision) >= 0
    && Array.isArray(candidate.rules)
    && candidate.rules.every((rule) => typeof rule.id === "string"
      && typeof rule.ingredient === "string" && ["swap", "add", "remove"].includes(rule.action))
    && (candidate.updatedAt === null || typeof candidate.updatedAt === "string");
}

export async function getSubstitutionOverlay(productionDate: string): Promise<SubstitutionOverlay> {
  const result = await unwrap(await client.GET("/api/v3/schedules/substitutions", {
    params: { query: { date: productionDate } },
  }));
  if (!isSubstitutionOverlay(result.overlay, productionDate)) {
    throw new ApiError("The server returned an incomplete substitution overlay. Refresh and retry.", 502);
  }
  return result.overlay;
}

export async function listSubstitutionProducts(): Promise<SubstitutionProduct[]> {
  const result = await unwrap(await client.GET("/api/v3/schedules/substitution-products"));
  if (!Array.isArray(result.products) || result.products.some((product) => typeof product.productId !== "string"
    || typeof product.productCode !== "string" || typeof product.productName !== "string"
    || typeof product.baseUnit !== "string")) {
    throw new ApiError("The substitution product list was incomplete. Refresh and retry.", 502);
  }
  return result.products;
}

export async function applySubstitutionCommand(
  request: SubstitutionCommandRequest,
): Promise<SubstitutionCommandResult> {
  const result = await client.POST("/api/v3/schedules/substitutions/commands", {
    params: { header: mutationHeaders() },
    body: request,
  });
  if (result.response.status === 409) {
    const conflict = result.error as Partial<components["schemas"]["SubstitutionCommandConflict"]> | undefined;
    if (conflict?.outcome === "conflict" && isSubstitutionOverlay(conflict.currentOverlay, request.date)) {
      return { overlay: conflict.currentOverlay, replayed: false, conflict: true };
    }
  }
  const accepted = await unwrap(result);
  if (accepted.outcome !== "accepted" || accepted.commandId !== request.requestId.toLowerCase()
    || !isSubstitutionOverlay(accepted.overlay, request.date)) {
    throw new ApiError("The server did not confirm the substitution change. Retry the same request.", 502);
  }
  return { overlay: accepted.overlay, replayed: accepted.replayed, conflict: false };
}

function isMixRecipe(value: unknown): value is MixRecipe {
  return object(value) && UUID.test(String(value.id)) && ["product", "prep"].includes(String(value.kind))
    && (value.productId === null || UUID.test(String(value.productId)))
    && (value.productName === null || typeof value.productName === "string")
    && typeof value.name === "string" && typeof value.notes === "string" && typeof value.batchSizeLbs === "string"
    && Number.isSafeInteger(value.daysEarly) && Number(value.daysEarly) >= 0 && Number(value.daysEarly) <= 365
    && typeof value.enabled === "boolean" && Number.isSafeInteger(value.revision) && Number(value.revision) >= 0
    && typeof value.updatedAt === "string" && Array.isArray(value.components)
    && value.components.every((component) => object(component) && UUID.test(String(component.ingredientProductId))
      && typeof component.ingredientName === "string" && typeof component.ouncesPerPizza === "string"
      && (component.referencePoundsPerBatch === null || typeof component.referencePoundsPerBatch === "string"));
}

export function isMixRecipeCatalog(value: unknown): value is MixRecipeCatalog {
  return object(value) && Array.isArray(value.recipes) && value.recipes.every(isMixRecipe)
    && Array.isArray(value.products) && value.products.every((product) => object(product)
      && UUID.test(String(product.productId)) && typeof product.productCode === "string"
      && typeof product.productName === "string" && typeof product.baseUnit === "string");
}

function finiteFields(value: Record<string, unknown>, fields: string[]): boolean {
  return fields.every((field) => typeof value[field] === "number" && Number.isFinite(value[field]) && Number(value[field]) >= 0);
}

function isMixContribution(value: unknown): value is MixPlanContribution {
  return object(value) && typeof value.key === "string" && (value.runId === null || UUID.test(String(value.runId)))
    && (value.scheduleRunId === null || UUID.test(String(value.scheduleRunId)))
    && ["schedule", "live"].includes(String(value.source)) && typeof value.label === "string"
    && (value.productId === null || UUID.test(String(value.productId))) && typeof value.productName === "string"
    && finiteFields(value, ["cases", "pizzas", "componentLbs"])
    && Array.isArray(value.ingredients) && value.ingredients.every((ingredient) => object(ingredient)
      && (ingredient.productId === null || UUID.test(String(ingredient.productId)))
      && typeof ingredient.name === "string"
      && (ingredient.ouncesPerPizza === null || (typeof ingredient.ouncesPerPizza === "number" && Number.isFinite(ingredient.ouncesPerPizza))))
    && Array.isArray(value.warnings) && value.warnings.every((warning) => typeof warning === "string");
}

function isMixPlanEntry(value: unknown): value is MixPlanEntry {
  return object(value) && typeof value.key === "string" && typeof value.productionDate === "string"
    && UUID.test(String(value.mixId)) && ["product", "prep"].includes(String(value.kind))
    && (value.productId === null || UUID.test(String(value.productId)))
    && (value.productName === null || typeof value.productName === "string")
    && typeof value.name === "string" && typeof value.notes === "string"
    && finiteFields(value, ["batchSizeLbs", "componentLbs", "wasteLbs", "startupLbs", "totalLbs",
      "manualAlreadyMadeLbs", "allocatedSurplusLbs", "alreadyMadeLbs", "remainingLbs", "actualMadeLbs"])
    && (value.batches === null || (typeof value.batches === "number" && Number.isFinite(value.batches) && value.batches >= 0))
    && Number.isSafeInteger(value.daysEarly) && Number.isSafeInteger(value.daysUntil) && Number.isSafeInteger(value.revision)
    && Array.isArray(value.components) && value.components.every((component) => object(component)
      && UUID.test(String(component.ingredientProductId)) && typeof component.ingredientName === "string"
      && finiteFields(component, ["plannedLbs", "pullLbs"])
      && (component.referencePoundsPerBatch === null || (typeof component.referencePoundsPerBatch === "number"
        && Number.isFinite(component.referencePoundsPerBatch) && component.referencePoundsPerBatch >= 0))
      && Array.isArray(component.missingRuns) && component.missingRuns.every((run) => typeof run === "string"))
    && Array.isArray(value.contributions) && value.contributions.every(isMixContribution)
    && Array.isArray(value.warnings) && value.warnings.every((warning) => typeof warning === "string")
    && typeof value.finalized === "boolean"
    && (value.finalization === null || (object(value.finalization)
      && finiteFields(value.finalization, ["actualMadeLbs", "freshLbs", "surplusLbs"])
      && UUID.test(String(value.finalization.firstRunId)) && typeof value.finalization.createdAt === "string"
      && Array.isArray(value.finalization.contributions) && value.finalization.contributions.every(isMixContribution)));
}

export function isMixPlan(value: unknown, makeDate?: string): value is MixPlan {
  return object(value) && typeof value.makeDate === "string" && (makeDate === undefined || value.makeDate === makeDate)
    && typeof value.derivedAt === "string" && Number.isFinite(Date.parse(value.derivedAt))
    && Array.isArray(value.groups) && value.groups.every((group) => object(group)
      && typeof group.productionDate === "string" && Number.isSafeInteger(group.daysUntil)
      && Array.isArray(group.entries) && group.entries.every(isMixPlanEntry));
}

export function isMixSurplus(value: unknown): value is MixSurplus {
  return object(value) && Number.isSafeInteger(value.revision) && Number(value.revision) >= 0
    && Array.isArray(value.lots) && value.lots.every((lot) => object(lot) && UUID.test(String(lot.id))
      && UUID.test(String(lot.mixId)) && (lot.productId === null || UUID.test(String(lot.productId)))
      && typeof lot.mixName === "string" && (lot.productName === null || typeof lot.productName === "string")
      && typeof lot.productionDate === "string" && ["manual", "automatic"].includes(String(lot.source))
      && ["amountMadeLbs", "surplusLbs", "allocatedLbs", "remainingLbs"].every((key) => typeof lot[key] === "string")
      && typeof lot.location === "string" && (lot.sourceFinalizationRunId === null || UUID.test(String(lot.sourceFinalizationRunId)))
      && typeof lot.voided === "boolean" && typeof lot.createdAt === "string"
      && Array.isArray(lot.allocations) && lot.allocations.every((allocation) => object(allocation)
        && UUID.test(String(allocation.id)) && typeof allocation.targetDate === "string"
        && typeof allocation.quantityLbs === "string" && typeof allocation.createdAt === "string"));
}

export async function getMixRecipeCatalog(): Promise<MixRecipeCatalog> {
  const result = await unwrap(await client.GET("/api/v3/mix-recipes"));
  if (!isMixRecipeCatalog(result.catalog)) throw new ApiError("The mix recipe catalog was incomplete. Refresh and retry.", 502);
  return result.catalog;
}

export async function getMixPlan(makeDate: string): Promise<MixPlan> {
  const result = await unwrap(await client.GET("/api/v3/mix-plan", { params: { query: { makeDate } } }));
  if (!isMixPlan(result.plan, makeDate)) throw new ApiError("The Mix Plan was incomplete. Refresh and retry.", 502);
  return result.plan;
}

export async function getMixSurplus(): Promise<MixSurplus> {
  const result = await unwrap(await client.GET("/api/v3/mix-surplus"));
  if (!isMixSurplus(result.surplus)) throw new ApiError("The mix surplus ledger was incomplete. Refresh and retry.", 502);
  return result.surplus;
}

export async function applyMixRecipeCommand(request: MixRecipeCommandRequest): Promise<MixRecipeCommandResult> {
  const result = await client.POST("/api/v3/mix-recipes/commands", {
    params: { header: mutationHeaders() }, body: request,
  });
  if (result.response.status === 409) {
    const conflict = result.error as Partial<components["schemas"]["MixRecipeCommandConflict"]> | undefined;
    if (conflict?.outcome === "conflict" && isMixRecipeCatalog(conflict.catalog)) {
      return { catalog: conflict.catalog, recipe: null, replayed: conflict.replayed ?? false, conflict: true };
    }
  }
  const accepted = await unwrap(result);
  if (accepted.outcome !== "accepted" || accepted.requestId !== request.requestId.toLowerCase()
    || !isMixRecipe(accepted.recipe) || !isMixRecipeCatalog(accepted.catalog)) {
    throw new ApiError("The server did not confirm the mix recipe change. Retry the same request.", 502);
  }
  return { catalog: accepted.catalog, recipe: accepted.recipe, replayed: accepted.replayed, conflict: false };
}

export async function applyMixPlanCommand(request: MixPlanCommandRequest): Promise<MixPlanCommandResult> {
  const result = await client.POST("/api/v3/mix-plan/commands", {
    params: { header: mutationHeaders() }, body: request,
  });
  if (result.response.status === 409) {
    const conflict = result.error as Partial<components["schemas"]["MixPlanCommandConflict"]> | undefined;
    if (conflict?.outcome === "conflict" && isMixPlan(conflict.plan, request.command.productionDate)) {
      return { plan: conflict.plan, replayed: conflict.replayed ?? false, conflict: true, reason: conflict.reason ?? null };
    }
  }
  const accepted = await unwrap(result);
  if (accepted.outcome !== "accepted" || accepted.requestId !== request.requestId.toLowerCase()
    || !isMixPlan(accepted.plan, request.command.productionDate)) {
    throw new ApiError("The server did not confirm the Mix Plan change. Retry the same request.", 502);
  }
  return { plan: accepted.plan, replayed: accepted.replayed, conflict: false, reason: null };
}

export async function applyMixSurplusCommand(request: MixSurplusCommandRequest): Promise<MixSurplusCommandResult> {
  const result = await client.POST("/api/v3/mix-surplus/commands", {
    params: { header: mutationHeaders() }, body: request,
  });
  if (result.response.status === 409) {
    const conflict = result.error as Partial<components["schemas"]["MixSurplusCommandConflict"]> | undefined;
    if (conflict?.outcome === "conflict" && isMixSurplus(conflict.surplus)) {
      return { surplus: conflict.surplus, replayed: conflict.replayed ?? false, conflict: true, reason: conflict.reason ?? null };
    }
  }
  const accepted = await unwrap(result);
  if (accepted.outcome !== "accepted" || accepted.requestId !== request.requestId.toLowerCase()
    || !isMixSurplus(accepted.surplus)) {
    throw new ApiError("The server did not confirm the mix surplus change. Retry the same request.", 502);
  }
  return { surplus: accepted.surplus, replayed: accepted.replayed, conflict: false, reason: null };
}

export async function previewProductionScheduleWorkbook(input: {
  fileName: string;
  workbookBase64: string;
  signal: AbortSignal;
}): Promise<ScheduleWorkbookPreview> {
  const { signal, ...body } = input;
  const result = await unwrap(await client.POST("/api/v3/schedules/import-preview", {
    params: { header: mutationHeaders() },
    body,
    signal,
  }));
  const preview = result.preview;
  if (!Array.isArray(preview.rows) || !Array.isArray(preview.errors)
    || !Array.isArray(preview.skipped) || typeof preview.multiDay !== "boolean") {
    throw new ApiError("The workbook review was incomplete. No schedule changes were made.", 502);
  }
  return preview;
}

function isScheduleImportDetail(value: unknown): value is ScheduleImportDetail {
  const candidate = value as Partial<ScheduleImportDetail> | null;
  return object(candidate) && typeof candidate.importId === "string" && UUID.test(candidate.importId)
    && object(candidate.source) && typeof candidate.source.fileName === "string"
    && typeof candidate.source.sha256 === "string" && candidate.source.parserVersion === "v1-schedule-import/1"
    && Array.isArray(candidate.runs) && Array.isArray(candidate.dates)
    && candidate.runs.every((run) => object(run) && typeof run.id === "string" && UUID.test(run.id)
      && typeof run.date === "string" && object(run.source)
      && (!run.mergedFrom || (Array.isArray(run.mergedFrom) && run.mergedFrom.every((pin) => object(pin)
        && typeof pin.sheet === "string" && Number.isSafeInteger(pin.row) && pin.row >= 1))))
    && candidate.dates.every((item) => object(item) && typeof item.productionDate === "string"
      && ["staged", "applied", "undone"].includes(item.status ?? "") && typeof item.undoAvailable === "boolean");
}

export async function listScheduleImports(limit = 50): Promise<ScheduleImportSummary[]> {
  const result = await unwrap(await client.GET("/api/v3/schedules/imports", { params: { query: { limit } } }));
  if (!Array.isArray(result.imports) || !result.imports.every((item) => object(item)
    && typeof item.importId === "string" && UUID.test(item.importId) && Array.isArray(item.dates))) {
    throw new ApiError("Schedule import history was incomplete. Refresh and try again.", 502);
  }
  return result.imports;
}

export async function getScheduleImport(importId: string): Promise<ScheduleImportDetail> {
  const result = await unwrap(await client.GET("/api/v3/schedules/imports/{importId}", {
    params: { path: { importId } },
  }));
  if (!isScheduleImportDetail(result.import) || result.import.importId !== importId.toLowerCase()) {
    throw new ApiError("The canonical schedule import was incomplete. Refresh and try again.", 502);
  }
  return result.import;
}

export async function stageScheduleImport(
  request: ScheduleImportStageRequest,
): Promise<{ detail: ScheduleImportDetail; replayed: boolean; unchanged: boolean }> {
  const result = await unwrap(await client.POST("/api/v3/schedules/imports", {
    params: { header: mutationHeaders() }, body: request,
  }));
  if ((result.outcome === "staged" || result.outcome === "unchanged")
    && isScheduleImportDetail(result.import)
    && result.import.source.sha256 === request.source.sha256
    && result.import.source.parserVersion === request.source.parserVersion
    && typeof result.replayed === "boolean") {
    if (result.outcome === "staged" && result.import.importId !== request.importId.toLowerCase()) {
      throw new ApiError("The server did not confirm the canonical schedule import. Retry the same request.", 502);
    }
    return { detail: result.import, replayed: result.replayed, unchanged: result.outcome === "unchanged" };
  }
  throw new ApiError("The server did not confirm the canonical schedule import. Retry the same request.", 502);
}

export async function applyOrUndoScheduleImport(
  action: "apply" | "undo", importId: string, request: ScheduleImportActionRequest,
): Promise<ScheduleImportActionResponse> {
  const path = action === "apply"
    ? "/api/v3/schedules/imports/{importId}/apply" as const
    : "/api/v3/schedules/imports/{importId}/undo" as const;
  const result = await client.POST(path, {
    params: { path: { importId }, header: mutationHeaders() }, body: request,
  });
  if (result.response.status === 409) {
    const conflict = result.error as Partial<ScheduleImportActionResponse> | undefined;
    if (conflict?.outcome === "conflict" && isProductionSchedule(conflict.schedule)
      && isScheduleImportDetail(conflict.import)) return conflict as ScheduleImportActionResponse;
  }
  const accepted = await unwrap(result);
  if (accepted.outcome !== "accepted" || !isProductionSchedule(accepted.schedule)
    || !isScheduleImportDetail(accepted.import) || accepted.productionDate !== request.date
    || accepted.import.importId !== importId.toLowerCase()) {
    throw new ApiError("The server did not confirm the schedule import change. Retry the same request.", 502);
  }
  return accepted as ScheduleImportActionResponse;
}

const SETUP_CATALOG_FAMILIES: SetupCatalogFamily[] = [
  "ingredients", "mixes", "die-types", "die-line-defaults", "production-rules",
  "freezer-pull-items", "run-templates", "manager-lists", "aliases",
];
const SOURCE_WORKBOOK_FAMILIES: SourceWorkbookFamily[] = [
  "spec-sheets", "premix-sheets", "cheese-mix-specs", "shipping-guides", "sauce-guides", "dough-guides",
];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isSetupCatalogRecord(value: unknown): value is SetupCatalogRecord {
  return object(value) && typeof value.code === "string" && typeof value.name === "string" && object(value.data);
}

function isSetupCatalogListedRecord(value: unknown): value is SetupCatalogListedRecord {
  const candidate = value as (SetupCatalogRecord & { fingerprint?: unknown }) | null;
  return isSetupCatalogRecord(candidate) && typeof candidate.fingerprint === "string"
    && /^[0-9a-f]{64}$/u.test(candidate.fingerprint);
}

const DIE_DEFAULT_FIELDS = [
  "crustsPerCycle", "cycleSpeed", "speedAdjustment", "freezerTime", "casesPerLayer",
  "preTunnelMin", "postTunnelMin", "pressOvenMin", "frontlineMin",
] as const;
const REQUIRED_DIE_DEFAULT_FIELDS = new Set<string>(DIE_DEFAULT_FIELDS.slice(0, 5));

function isReviewedDieLineSettings(value: unknown): value is ReviewedDieLineSettings {
  return object(value) && Object.keys(value).length === DIE_DEFAULT_FIELDS.length
    && DIE_DEFAULT_FIELDS.every((key) => {
      const item = value[key];
      return (typeof item === "number" && Number.isFinite(item) && item >= 0)
        || (item === null && !REQUIRED_DIE_DEFAULT_FIELDS.has(key));
    });
}

function isReviewedDieDefault(value: unknown): value is ReviewedDieDefault {
  return object(value) && typeof value.code === "string" && typeof value.name === "string"
    && ["active", "disabled", "unreviewed"].includes(String(value.status))
    && Number.isSafeInteger(value.revision) && Number(value.revision) >= 0
    && (value.defaults === null || isReviewedDieLineSettings(value.defaults))
    && (value.suggestedDefaults === null || isReviewedDieLineSettings(value.suggestedDefaults));
}

function isDieDefaultHistoryItem(value: unknown): value is DieDefaultHistoryItem {
  return object(value) && typeof value.id === "string" && UUID.test(value.id)
    && typeof value.dieCode === "string" && typeof value.actorId === "string" && UUID.test(value.actorId)
    && ["created", "updated", "retired", "re-enabled"].includes(String(value.action))
    && Number.isSafeInteger(value.revision) && Number(value.revision) >= 1
    && (value.before === null || object(value.before)) && object(value.after)
    && typeof value.occurredAt === "string";
}

export function isSourceImportSummary(value: unknown): value is SourceImportSummary {
  return object(value)
    && SOURCE_WORKBOOK_FAMILIES.includes(value.sourceFamily as SourceWorkbookFamily)
    && typeof value.sourceSha256 === "string" && /^[0-9a-f]{64}$/u.test(value.sourceSha256)
    && ["v1-source-import/1", "v1-source-import/2"].includes(String(value.parserVersion))
    && ["sourceRows", "importedRows", "skippedRows", "unresolvedRows"].every((key) =>
      Number.isSafeInteger(value[key]) && Number(value[key]) >= 0 && Number(value[key]) <= 2000);
}

function isSourceWorkbookPreview(value: unknown): value is SourceWorkbookPreview {
  if (!object(value) || !SOURCE_WORKBOOK_FAMILIES.includes(value.family as SourceWorkbookFamily)) return false;
  const targetFamily = value.family === "premix-sheets" ? "mixes" : "run-templates";
  return value.targetFamily === targetFamily && value.parserVersion === "v1-source-import/2"
    && typeof value.fileSha256 === "string" && /^[0-9a-f]{64}$/u.test(value.fileSha256)
    && Number.isSafeInteger(value.sourceRows) && Number(value.sourceRows) >= 0 && Number(value.sourceRows) <= 2000
    && Number.isSafeInteger(value.proposedRows) && Number(value.proposedRows) >= 0 && Number(value.proposedRows) <= 2000
    && Number.isSafeInteger(value.skippedRows) && Number(value.skippedRows) >= 0 && Number(value.skippedRows) <= 2000
    && Array.isArray(value.records) && value.records.length === value.proposedRows
    && value.records.every((item) => object(item) && typeof item.source === "string" && item.source.length <= 240
      && item.targetFamily === targetFamily && isSetupCatalogRecord(item.record)
      && (item.sourceDetails === undefined || (object(item.sourceDetails) && JSON.stringify(item.sourceDetails).length <= 20_000)))
    && Array.isArray(value.unresolvedRows) && value.unresolvedRows.length <= 2000
    && value.unresolvedRows.every((item) => object(item) && typeof item.source === "string" && item.source.length <= 240
      && typeof item.reason === "string" && item.reason.length <= 300);
}

function isSetupCatalogHistoryItem(value: unknown): value is SetupCatalogHistoryItem {
  return object(value) && typeof value.id === "string" && UUID.test(value.id) && value.revision === 1
    && typeof value.family === "string" && ["staged", "applied", "undone"].includes(String(value.status))
    && Number.isSafeInteger(value.rowCount) && Number(value.rowCount) >= 1
    && typeof value.createdBy === "string" && typeof value.createdAt === "string"
    && (value.appliedAt === null || typeof value.appliedAt === "string")
    && (value.undoneAt === null || typeof value.undoneAt === "string")
    && (value.sourceSummary == null || isSourceImportSummary(value.sourceSummary));
}

function isSetupCatalogDetail(value: unknown): value is SetupCatalogDetail {
  if (!isSetupCatalogHistoryItem(value)) return false;
  const candidate = value as SetupCatalogHistoryItem & Partial<SetupCatalogDetail>;
  return Array.isArray(candidate.records) && candidate.records.length === value.rowCount
    && candidate.records.every(isSetupCatalogRecord)
    && Array.isArray(candidate.sourceRecords) && candidate.sourceRecords.every((item) =>
      object(item) && typeof item.code === "string" && object(item.source)
      && typeof item.source.workbook === "string" && typeof item.source.cell === "string"
      && (item.sourceDetails === null || object(item.sourceDetails)))
    && (candidate.editorBefore === null || isSetupCatalogRecord(candidate.editorBefore))
    && (candidate.before === null || (Array.isArray(candidate.before) && candidate.before.every(object)))
    && (candidate.after === null || (Array.isArray(candidate.after) && candidate.after.every(object)));
}

function isCombinedSetupReviewSummary(value: unknown): value is CombinedSetupReviewSummary {
  return object(value) && typeof value.id === "string" && UUID.test(value.id)
    && typeof value.createdBy === "string" && UUID.test(value.createdBy)
    && typeof value.createdAt === "string"
    && Number.isSafeInteger(value.importCount) && Number(value.importCount) >= 1 && Number(value.importCount) <= 100
    && Number.isSafeInteger(value.recordCount) && Number(value.recordCount) >= 1 && Number(value.recordCount) <= 2000;
}

function isSourceCitation(value: unknown): boolean {
  return value === null || (object(value) && typeof value.workbook === "string" && typeof value.cell === "string");
}

function isCombinedSetupReview(value: unknown): value is CombinedSetupReview {
  if (!object(value) || typeof value.id !== "string" || !UUID.test(value.id)
    || typeof value.createdBy !== "string" || !UUID.test(value.createdBy)
    || typeof value.createdAt !== "string" || typeof value.replayed !== "boolean"
    || !Array.isArray(value.dependencyOrder) || value.dependencyOrder.length !== SOURCE_WORKBOOK_FAMILIES.length
    || !value.dependencyOrder.every((family) => SOURCE_WORKBOOK_FAMILIES.includes(family as SourceWorkbookFamily))
    || !Array.isArray(value.imports) || value.imports.length < 1 || value.imports.length > 100
    || !Array.isArray(value.entries) || !Array.isArray(value.missingDependencies)
    || !Array.isArray(value.unresolvedIdentities) || !object(value.summary)) return false;
  const summary = value.summary as Record<string, unknown>;
  const citationsValid = (item: unknown) => object(item) && isSourceCitation(item.source)
    && (item.sourceDetails === null || object(item.sourceDetails))
    && typeof item.importId === "string" && UUID.test(item.importId) && item.revision === 1
    && ["staged", "applied"].includes(String(item.importStatus))
    && SOURCE_WORKBOOK_FAMILIES.includes(item.sourceFamily as SourceWorkbookFamily)
    && typeof item.sourceSha256 === "string" && /^[0-9a-f]{64}$/u.test(item.sourceSha256)
    && ["v1-source-import/1", "v1-source-import/2"].includes(String(item.parserVersion));
  return value.imports.every((item) => object(item) && typeof item.importId === "string" && UUID.test(item.importId)
      && item.revision === 1 && ["mixes", "run-templates"].includes(String(item.family))
      && ["staged", "applied"].includes(String(item.status))
      && Number.isSafeInteger(item.rowCount) && Number(item.rowCount) >= 1 && isSourceImportSummary(item.sourceSummary))
    && value.entries.every((entry) => object(entry) && ["mixes", "run-templates"].includes(String(entry.targetFamily))
      && typeof entry.code === "string" && typeof entry.field === "string"
      && typeof entry.currentRecordPresent === "boolean" && Array.isArray(entry.proposedValues)
      && ["fill", "match", "mismatch", "conflict"].includes(String(entry.disposition))
      && typeof entry.requiresDecision === "boolean" && Array.isArray(entry.proposals)
      && entry.proposals.length >= 1 && entry.proposals.every((proposal) => citationsValid(proposal)
        && typeof proposal.code === "string"))
    && value.missingDependencies.every((item) => citationsValid(item) && item.targetFamily === "run-templates"
      && typeof item.code === "string" && typeof item.field === "string" && typeof item.reference === "string"
      && item.reason === "no-unique-exact-or-normalized-match" && item.suggestionOnly === true
      && Array.isArray(item.suggestions) && item.suggestions.every((suggestion: unknown) => object(suggestion)
        && typeof suggestion.code === "string" && typeof suggestion.name === "string"))
    && value.unresolvedIdentities.every((item) => object(item)
      && ["ambiguous-name", "ambiguous-dependency"].includes(String(item.type))
      && ["mixes", "run-templates"].includes(String(item.targetFamily))
      && typeof item.normalizedName === "string" && (item.reference === null || typeof item.reference === "string")
      && Array.isArray(item.candidates) && item.candidates.every(object) && Array.isArray(item.suggestions))
    && ["imports", "records", "fills", "matches", "mismatches", "conflicts", "missingDependencies", "unresolvedIdentities"]
      .every((key) => Number.isSafeInteger(summary[key]) && Number(summary[key]) >= 0);
}

function isSetupMasterRecord(value: unknown): value is SetupMasterRecord {
  return object(value) && typeof value.code === "string" && typeof value.name === "string"
    && typeof value.productCode === "string" && object(value.data);
}

function isSetupMasterListedRecord(value: unknown): value is SetupMasterListedRecord {
  const candidate = value as (SetupMasterRecord & { fingerprint?: unknown }) | null;
  return isSetupMasterRecord(candidate) && typeof candidate.fingerprint === "string"
    && /^[0-9a-f]{64}$/u.test(candidate.fingerprint);
}

function isSetupImportProduct(value: unknown): value is components["schemas"]["SetupImportProduct"] {
  return object(value) && typeof value.code === "string" && typeof value.name === "string"
    && typeof value.unit === "string";
}

function isSetupImportHistoryItem(value: unknown): value is SetupImportHistoryItem {
  return object(value) && typeof value.id === "string" && UUID.test(value.id)
    && ["products", "recipes", "production-setups"].includes(String(value.kind))
    && ["staged", "applied", "undone"].includes(String(value.status))
    && Number.isSafeInteger(value.rowCount) && Number(value.rowCount) >= 1
    && typeof value.createdBy === "string" && UUID.test(value.createdBy)
    && (value.appliedBy === null || (typeof value.appliedBy === "string" && UUID.test(value.appliedBy)))
    && (value.undoneBy === null || (typeof value.undoneBy === "string" && UUID.test(value.undoneBy)))
    && typeof value.createdAt === "string"
    && (value.appliedAt === null || typeof value.appliedAt === "string")
    && (value.undoneAt === null || typeof value.undoneAt === "string");
}

function isSetupImportDetail(value: unknown): value is SetupImportDetail {
  if (!isSetupImportHistoryItem(value)) return false;
  const candidate = value as SetupImportHistoryItem & Partial<SetupImportDetail>;
  return Array.isArray(candidate.records) && candidate.records.length === value.rowCount
    && candidate.records.every((record) => value.kind === "products"
      ? isSetupImportProduct(record)
      : isSetupMasterRecord(record))
    && (candidate.editorBefore === null || isSetupMasterRecord(candidate.editorBefore))
    && (candidate.before === null || (Array.isArray(candidate.before) && candidate.before.every(object)))
    && (candidate.after === null || (Array.isArray(candidate.after) && candidate.after.every(object)));
}

export async function previewSourceWorkbook(input: {
  family: SourceWorkbookFamily;
  fileName: string;
  workbookBase64: string;
  signal: AbortSignal;
}): Promise<SourceWorkbookPreview> {
  const { signal, ...body } = input;
  const result = await unwrap(await client.POST("/api/v3/setup-catalog/imports/workbooks/preview", {
    params: { header: mutationHeaders() },
    body,
    signal,
  }));
  if (!isSourceWorkbookPreview(result) || result.family !== body.family) {
    throw new ApiError("The server returned an incomplete source-workbook review. Nothing was staged.", 502);
  }
  return result;
}

export async function listSetupCatalogImports(): Promise<SetupCatalogHistoryItem[]> {
  const result = await unwrap(await client.GET("/api/v3/setup-catalog/imports", {
    params: { query: { limit: 50 } },
  }));
  if (!Array.isArray(result.imports) || !result.imports.every(isSetupCatalogHistoryItem)) {
    throw new ApiError("The server returned incomplete setup import history. Refresh and retry.", 502);
  }
  return result.imports;
}

export async function listSetupCatalogRecords(
  family: SetupCatalogFamily,
  after: string | null = null,
): Promise<SetupCatalogRecordPage> {
  const result = await unwrap(await client.GET("/api/v3/setup-catalog/records", {
    params: { query: { family, limit: 100, ...(after ? { after } : {}) } },
  }));
  if (result.family !== family || !Array.isArray(result.records) || result.records.length > 100
    || !result.records.every(isSetupCatalogListedRecord)
    || (result.nextCursor !== null
      && (typeof result.nextCursor !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/u.test(result.nextCursor)))) {
    throw new ApiError("The server returned an incomplete setup catalog page. Refresh and retry.", 502);
  }
  return result;
}

export async function stageSetupCatalogEdit(
  request: SetupCatalogEditRequest,
): Promise<SetupCatalogStageResponse> {
  const result = await unwrap(await client.POST("/api/v3/setup-catalog/edits", {
    params: { header: mutationHeaders() },
    body: request,
  }));
  if (result.outcome !== "staged" || !UUID.test(result.importId) || result.family !== request.family
    || result.rowCount !== 1 || typeof result.replayed !== "boolean"
    || !Array.isArray(result.records) || result.records.length !== 1 || !isSetupCatalogRecord(result.records[0])) {
    throw new ApiError("The server did not return a complete typed setup review. Retry the same request.", 502);
  }
  return result;
}

export async function getSetupCatalogImport(importId: string): Promise<SetupCatalogDetail> {
  const result = await unwrap(await client.GET("/api/v3/setup-catalog/imports/{importId}", {
    params: { path: { importId } },
  }));
  if (!isSetupCatalogDetail(result)) {
    throw new ApiError("The stored setup review was incomplete. Reload history and retry.", 502);
  }
  return result;
}

export async function stageSetupCatalogImport(
  request: SetupCatalogStageRequest,
): Promise<SetupCatalogStageResponse & { unchanged: boolean }> {
  const result = await unwrap(await client.POST("/api/v3/setup-catalog/imports", {
    params: { header: mutationHeaders() },
    body: request,
  }));
  if (result.outcome === "unchanged") {
    if (!UUID.test(result.importId) || !SETUP_CATALOG_FAMILIES.includes(result.family)
      || result.family !== request.family || typeof result.replayed !== "boolean"
      || !request.sourceSummary || !isSourceImportSummary(result.sourceSummary)
      || result.sourceSummary.sourceSha256 !== request.sourceSummary.sourceSha256
      || result.sourceSummary.sourceFamily !== request.sourceSummary.sourceFamily) {
      throw new ApiError("The server did not confirm the unchanged setup review. Retry the same request.", 502);
    }
    return { ...result, unchanged: true };
  }
  if (result.outcome !== "staged" || !UUID.test(result.importId) || result.revision !== 1
    || !SETUP_CATALOG_FAMILIES.includes(result.family) || result.family !== request.family
    || !Number.isSafeInteger(result.rowCount) || result.rowCount < 1
    || !Array.isArray(result.records) || result.records.length !== result.rowCount
    || !result.records.every(isSetupCatalogRecord) || typeof result.replayed !== "boolean"
    || (request.sourceSummary
      ? !isSourceImportSummary(result.sourceSummary)
        || !(["sourceFamily", "sourceSha256", "parserVersion", "sourceRows", "importedRows", "skippedRows", "unresolvedRows"] as const)
          .every((key) => result.sourceSummary?.[key] === request.sourceSummary?.[key])
      : result.sourceSummary != null)) {
    throw new ApiError("The server did not return a complete staged setup review. Retry the same request.", 502);
  }
  return { ...result, unchanged: false };
}

export async function listCombinedSetupReviews(): Promise<CombinedSetupReviewSummary[]> {
  const result = await unwrap(await client.GET("/api/v3/setup-catalog/combined-reviews", {
    params: { query: { limit: 50 } },
  }));
  if (!Array.isArray(result.reviews) || !result.reviews.every(isCombinedSetupReviewSummary)) {
    throw new ApiError("The server returned incomplete combined-review history. Refresh and retry.", 502);
  }
  return result.reviews;
}

export async function createCombinedSetupReview(
  request: CombinedSetupReviewRequest,
): Promise<CombinedSetupReview> {
  const result = await unwrap(await client.POST("/api/v3/setup-catalog/combined-reviews", {
    params: { header: mutationHeaders() },
    body: request,
  }));
  const expectedIds = [...request.importIds].sort().join("\u0000");
  if (!isCombinedSetupReview(result)
    || result.imports.map((item) => item.importId).sort().join("\u0000") !== expectedIds) {
    throw new ApiError("The server did not return the complete pinned combined review. Retry the same request.", 502);
  }
  return result;
}

export async function getCombinedSetupReview(reviewId: string): Promise<CombinedSetupReview> {
  const result = await unwrap(await client.GET("/api/v3/setup-catalog/combined-reviews/{reviewId}", {
    params: { path: { reviewId } },
  }));
  if (!isCombinedSetupReview(result) || result.id !== reviewId) {
    throw new ApiError("The stored combined review was incomplete. Reload history and retry.", 502);
  }
  return result;
}

export async function actOnSetupCatalogImport(
  importId: string,
  action: "apply" | "undo",
): Promise<SetupCatalogActionResult> {
  const path = action === "apply"
    ? "/api/v3/setup-catalog/imports/{importId}/apply"
    : "/api/v3/setup-catalog/imports/{importId}/undo";
  const result = await unwrap(await client.POST(path, {
    params: { path: { importId }, header: mutationHeaders() },
    body: {},
  }));
  const expectedOutcome = action === "apply" ? "applied" : "undone";
  if (result.outcome !== expectedOutcome || result.importId !== importId || typeof result.replayed !== "boolean") {
    throw new ApiError("The server did not confirm the setup action. Reload history before retrying.", 502);
  }
  return result;
}

export async function listSetupImports(): Promise<SetupImportHistoryItem[]> {
  const result = await unwrap(await client.GET("/api/v3/imports", {
    params: { query: { limit: 50 } },
  }));
  if (!Array.isArray(result.imports) || !result.imports.every(isSetupImportHistoryItem)) {
    throw new ApiError("The server returned incomplete setup import history. Refresh and retry.", 502);
  }
  return result.imports;
}

export async function listSetupMasterRecords(
  kind: SetupMasterKind,
  after: string | null = null,
): Promise<SetupMasterRecordPage> {
  const result = await unwrap(await client.GET("/api/v3/imports/records", {
    params: { query: { kind, limit: 100, ...(after ? { after } : {}) } },
  }));
  if (result.kind !== kind || !Array.isArray(result.records) || result.records.length > 100
    || !result.records.every(isSetupMasterListedRecord)
    || (result.nextCursor !== null
      && (typeof result.nextCursor !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/u.test(result.nextCursor)))) {
    throw new ApiError("The server returned an incomplete setup record page. Refresh and retry.", 502);
  }
  return result;
}

export async function stageSetupMasterEdit(
  request: SetupMasterEditRequest,
): Promise<SetupMasterStageResponse> {
  const result = await unwrap(await client.POST("/api/v3/imports/edits", {
    params: { header: mutationHeaders() },
    body: request,
  }));
  if (result.outcome !== "staged" || !UUID.test(result.importId) || result.kind !== request.kind
    || result.rowCount !== 1 || typeof result.replayed !== "boolean"
    || !Array.isArray(result.records) || result.records.length !== 1 || !isSetupMasterRecord(result.records[0])) {
    throw new ApiError("The server did not return a complete typed capacity review. Retry the same request.", 502);
  }
  return result;
}

export async function getSetupImport(importId: string): Promise<SetupImportDetail> {
  const result = await unwrap(await client.GET("/api/v3/imports/{importId}", {
    params: { path: { importId } },
  }));
  if (!isSetupImportDetail(result.import)) {
    throw new ApiError("The stored setup review was incomplete. Reload history and retry.", 502);
  }
  return result.import;
}

export async function actOnSetupImport(
  importId: string,
  action: "apply" | "undo",
): Promise<SetupImportActionResult> {
  const path = action === "apply"
    ? "/api/v3/imports/{importId}/apply"
    : "/api/v3/imports/{importId}/undo";
  const result = await unwrap(await client.POST(path, {
    params: { path: { importId }, header: mutationHeaders() },
    body: {},
  }));
  const expectedOutcome = action === "apply" ? "applied" : "undone";
  if (result.outcome !== expectedOutcome || result.importId !== importId || typeof result.replayed !== "boolean") {
    throw new ApiError("The server did not confirm the setup action. Reload history before retrying.", 502);
  }
  return result;
}

export async function listReviewedDieDefaults(): Promise<ReviewedDieDefaults> {
  const result = await unwrap(await client.GET("/api/v3/inventory/die-defaults", {
    params: { query: { limit: 50 } },
  }));
  if (!Array.isArray(result.defaults) || !result.defaults.every(isReviewedDieDefault)
    || !Array.isArray(result.history) || !result.history.every(isDieDefaultHistoryItem)) {
    throw new ApiError("The reviewed die defaults were incomplete. Refresh and retry.", 502);
  }
  return result;
}

export async function saveReviewedDieDefault(
  request: DieDefaultSaveRequest,
): Promise<DieDefaultSaveResult> {
  const result = await unwrap(await client.POST("/api/v3/inventory/die-defaults", {
    params: { header: mutationHeaders() },
    body: request,
  }));
  if (!["created", "updated", "retired", "re-enabled"].includes(result.outcome)
    || result.dieCode.toLocaleLowerCase("en-US") !== request.dieCode.toLocaleLowerCase("en-US")
    || result.revision !== request.expectedRevision + 1
    || result.status !== (request.enabled ? "active" : "disabled")
    || !isReviewedDieLineSettings(result.defaults) || typeof result.replayed !== "boolean") {
    throw new ApiError("The server did not confirm the reviewed die default. Reload before retrying.", 502);
  }
  return result;
}

const INVENTORY_CODE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/u;
const INVENTORY_QUANTITY = /^-?(?:0|[1-9][0-9]{0,11})(?:\.[0-9]{1,6})?$/u;

function isWarehouseCreation(
  value: unknown,
): value is Omit<Warehouse, "isProduction"> & Partial<Pick<Warehouse, "isProduction">> {
  return object(value) && UUID.test(String(value.id)) && typeof value.name === "string"
    && value.name.length > 0 && value.name.length <= 120 && typeof value.active === "boolean"
    && typeof value.createdAt === "string" && typeof value.openingCountApplied === "boolean";
}

function isWarehouse(value: unknown): value is Warehouse {
  return isWarehouseCreation(value) && typeof value.isProduction === "boolean";
}

function isInventoryProduct(value: unknown): value is InventoryProduct {
  return object(value) && UUID.test(String(value.id)) && typeof value.code === "string"
    && INVENTORY_CODE.test(value.code) && typeof value.name === "string" && typeof value.unit === "string"
    && typeof value.active === "boolean";
}

function isStockItem(value: unknown): value is StockItem {
  return object(value) && UUID.test(String(value.productId)) && typeof value.code === "string"
    && INVENTORY_CODE.test(value.code) && typeof value.name === "string" && typeof value.unit === "string"
    && typeof value.quantity === "string" && INVENTORY_QUANTITY.test(value.quantity) && !value.quantity.startsWith("-")
    && Number.isSafeInteger(value.revision) && Number(value.revision) >= 0;
}

function isInventoryMovement(value: unknown): value is InventoryMovement {
  return object(value) && UUID.test(String(value.id)) && UUID.test(String(value.movementGroupId))
    && typeof value.productCode === "string" && INVENTORY_CODE.test(value.productCode)
    && typeof value.productName === "string" && typeof value.unit === "string"
    && ["receipt", "adjustment", "transfer_out", "transfer_in", "opening_count", "run_consumption"].includes(String(value.type))
    && typeof value.quantityDelta === "string" && INVENTORY_QUANTITY.test(value.quantityDelta)
    && typeof value.reason === "string" && UUID.test(String(value.actorId)) && typeof value.occurredAt === "string";
}

function isOpeningCountRows(value: unknown): value is OpeningCount["rows"] {
  return Array.isArray(value) && value.length >= 1 && value.length <= 2000 && value.every((row) =>
    object(row) && typeof row.productCode === "string" && INVENTORY_CODE.test(row.productCode)
    && typeof row.quantity === "string" && INVENTORY_QUANTITY.test(row.quantity) && !row.quantity.startsWith("-"));
}

function isOpeningCountSummary(value: unknown): value is OpeningCountSummary {
  return object(value) && UUID.test(String(value.id)) && UUID.test(String(value.warehouseId))
    && typeof value.warehouseName === "string" && ["staged", "reviewed", "applied"].includes(String(value.status))
    && Number.isSafeInteger(value.rowCount) && Number(value.rowCount) >= 1 && Number(value.rowCount) <= 2000
    && UUID.test(String(value.createdBy))
    && (value.reviewedBy === null || UUID.test(String(value.reviewedBy)))
    && (value.appliedBy === null || UUID.test(String(value.appliedBy)))
    && typeof value.createdAt === "string"
    && (value.reviewedAt === null || typeof value.reviewedAt === "string")
    && (value.appliedAt === null || typeof value.appliedAt === "string");
}

function isOpeningCountRecord(value: unknown): value is OpeningCountRecord {
  return object(value) && UUID.test(String(value.id)) && UUID.test(String(value.warehouseId))
    && ["staged", "reviewed", "applied"].includes(String(value.status)) && isOpeningCountRows(value.rows)
    && UUID.test(String(value.createdBy))
    && (value.reviewedBy === null || UUID.test(String(value.reviewedBy)))
    && (value.appliedBy === null || UUID.test(String(value.appliedBy)))
    && typeof value.createdAt === "string"
    && (value.reviewedAt === null || typeof value.reviewedAt === "string")
    && (value.appliedAt === null || typeof value.appliedAt === "string")
    && (value.result === null || object(value.result));
}

function isOpeningCountResult(value: unknown): value is OpeningCountResult {
  return object(value) && ["reviewed", "applied"].includes(String(value.outcome))
    && UUID.test(String(value.countId)) && UUID.test(String(value.warehouseId))
    && Number.isSafeInteger(value.rowCount) && Number(value.rowCount) >= 1 && typeof value.replayed === "boolean";
}

const CALENDAR_DATE = /^\d{4}-\d{2}-\d{2}$/u;

function isCycleCountSchedule(value: unknown): value is CycleCountSchedule {
  return object(value) && typeof value.section === "string" && value.section.length >= 1 && value.section.length <= 120
    && Number.isSafeInteger(value.cadenceDays) && Number(value.cadenceDays) >= 1 && Number(value.cadenceDays) <= 365
    && typeof value.enabled === "boolean" && (value.lastCountedOn === null
      || (typeof value.lastCountedOn === "string" && CALENDAR_DATE.test(value.lastCountedOn)))
    && Number.isSafeInteger(value.revision) && Number(value.revision) >= 1 && typeof value.due === "boolean"
    && (value.overdueDays === null || (Number.isSafeInteger(value.overdueDays) && Number(value.overdueDays) >= 0));
}

function isUnsignedQuantity(value: unknown): value is string {
  return typeof value === "string" && INVENTORY_QUANTITY.test(value) && !value.startsWith("-");
}

function isNullableUnsignedQuantity(value: unknown): value is string | null {
  return value === null || isUnsignedQuantity(value);
}

function hasWarehouseReorderPointFields(value: Record<string, unknown>): boolean {
  return UUID.test(String(value.productId)) && INVENTORY_CODE.test(String(value.productCode))
    && typeof value.productName === "string" && value.productName.length > 0 && typeof value.unit === "string"
    && value.unit.length > 0 && isUnsignedQuantity(value.threshold);
}

function isWarehouseReorderPoint(value: unknown): value is WarehouseGuidance["settings"]["reorderPoints"][number] {
  return object(value) && hasWarehouseReorderPointFields(value);
}

function isReorderGuidance(value: unknown): value is WarehouseGuidance["reorder"][number] {
  return object(value) && hasWarehouseReorderPointFields(value) && isUnsignedQuantity(value.onHand)
    && isUnsignedQuantity(value.scheduledDemand) && typeof value.projectedOnHand === "string"
    && INVENTORY_QUANTITY.test(value.projectedOnHand) && isUnsignedQuantity(value.suggestedQuantity);
}

function isUseFirstGuidance(value: unknown): value is WarehouseGuidance["useFirst"][number] {
  return object(value) && UUID.test(String(value.lotId)) && UUID.test(String(value.productId))
    && UUID.test(String(value.warehouseId)) && INVENTORY_CODE.test(String(value.productCode))
    && typeof value.productName === "string" && value.productName.length > 0
    && typeof value.unit === "string" && value.unit.length > 0 && typeof value.warehouseName === "string"
    && value.warehouseName.length > 0 && typeof value.lotNumber === "string" && value.lotNumber.length > 0
    && isUnsignedQuantity(value.quantity) && typeof value.expiresOn === "string" && CALENDAR_DATE.test(value.expiresOn)
    && Number.isSafeInteger(value.daysLeft) && typeof value.expired === "boolean" && typeof value.demandedToday === "boolean";
}

function isWarehouseNeeds(value: unknown): value is WarehouseGuidance["warehouseNeeds"] {
  return object(value) && Array.isArray(value.warnings) && value.warnings.every((warning) => typeof warning === "string" && warning.length > 0)
    && Array.isArray(value.groups) && value.groups.every((group) => object(group) && typeof group.area === "string"
      && ["Dough", "Sauce", "Frontline", "Packaging"].includes(group.area) && Array.isArray(group.items)
      && group.items.every((item) => object(item) && UUID.test(String(item.productId))
        && INVENTORY_CODE.test(String(item.productCode)) && typeof item.productName === "string" && item.productName.length > 0
        && (item.unit === null || (typeof item.unit === "string" && item.unit.length > 0))
        && isNullableUnsignedQuantity(item.quantity) && typeof item.resolved === "boolean" && Array.isArray(item.runs)
        && item.runs.every((run) => object(run) && UUID.test(String(run.scheduleRunId))
          && typeof run.productionDate === "string" && CALENDAR_DATE.test(run.productionDate)
          && typeof run.runLabel === "string" && isNullableUnsignedQuantity(run.quantity) && typeof run.resolved === "boolean"
          && (run.warning === null || (typeof run.warning === "string" && run.warning.length > 0))
          && (run.resolved ? run.warning === null : run.warning !== null))));
}

function isTransferGuidance(value: unknown): value is WarehouseGuidance["transferGuidance"][number] {
  return object(value) && UUID.test(String(value.warehouseId)) && UUID.test(String(value.productId))
    && INVENTORY_CODE.test(String(value.productCode)) && typeof value.warehouseName === "string" && value.warehouseName.length > 0
    && typeof value.productName === "string" && value.productName.length > 0 && typeof value.unit === "string" && value.unit.length > 0
    && isUnsignedQuantity(value.needed) && isUnsignedQuantity(value.onSite) && isUnsignedQuantity(value.offSite)
    && isUnsignedQuantity(value.shortfall) && isUnsignedQuantity(value.suggestedQuantity) && Array.isArray(value.sources)
    && value.sources.every((source) => object(source) && UUID.test(String(source.warehouseId))
      && typeof source.warehouseName === "string" && source.warehouseName.length > 0 && isUnsignedQuantity(source.quantity));
}

function isSwitchoverGuidance(value: unknown): value is WarehouseGuidance["switchovers"][number] {
  return object(value) && UUID.test(String(value.runId)) && typeof value.runLabel === "string" && value.runLabel.length > 0
    && isUnsignedQuantity(value.pressCasesLeft) && typeof value.skidsLeft === "number" && Number.isFinite(value.skidsLeft)
    && value.skidsLeft >= 0 && value.skidsLeft <= 2 && typeof value.packagingStage === "boolean" && typeof value.shortRun === "boolean"
    && isTimestamp(value.pressStopAt) && isTimestamp(value.lineClearAt) && Array.isArray(value.nextRunLabels)
    && value.nextRunLabels.every((label) => typeof label === "string" && label.length > 0);
}

function isWarehouseGuidance(value: unknown): value is WarehouseGuidance {
  if (!object(value) || typeof value.factoryDate !== "string" || !CALENDAR_DATE.test(value.factoryDate)
    || !Array.isArray(value.cycleCounts) || !value.cycleCounts.every(isCycleCountSchedule)
    || !object(value.freezerPull) || !Array.isArray(value.freezerPull.groups)
    || !object(value.settings) || !Number.isSafeInteger(value.settings.expirySoonDays)
    || Number(value.settings.expirySoonDays) < 0 || Number(value.settings.expirySoonDays) > 365
    || !Number.isSafeInteger(value.settings.revision) || Number(value.settings.revision) < 0
    || !Array.isArray(value.settings.reorderPoints) || !value.settings.reorderPoints.every(isWarehouseReorderPoint)
    || !Array.isArray(value.reorder) || !value.reorder.every(isReorderGuidance)
    || !Array.isArray(value.useFirst) || !value.useFirst.every(isUseFirstGuidance)
    || !isWarehouseNeeds(value.warehouseNeeds) || !Array.isArray(value.transferGuidance)
    || !value.transferGuidance.every(isTransferGuidance) || !Array.isArray(value.switchovers)
    || !value.switchovers.every(isSwitchoverGuidance)) return false;
  return value.freezerPull.groups.every((group) => object(group) && UUID.test(String(group.runId))
    && typeof group.productionDate === "string" && CALENDAR_DATE.test(group.productionDate)
    && INVENTORY_CODE.test(String(group.productCode)) && Number.isSafeInteger(group.targetCases)
    && Number(group.targetCases) >= 1 && Number.isSafeInteger(group.effectiveTargetCases)
    && Number(group.effectiveTargetCases) >= 0 && Number(group.effectiveTargetCases) <= Number(group.targetCases)
    && Array.isArray(group.items) && group.items.every((item) => object(item) && INVENTORY_CODE.test(String(item.code))
      && typeof item.ingredientName === "string" && item.ingredientName.length > 0
      && INVENTORY_CODE.test(String(item.productCode)) && typeof item.resolved === "boolean"
      && isNullableUnsignedQuantity(item.quantity)
      && (item.unit === null || (typeof item.unit === "string" && item.unit.length > 0))
      && (item.warning === null || (typeof item.warning === "string" && item.warning.length > 0))
      && (item.resolved ? item.quantity !== null && item.unit !== null && item.warning === null : item.warning !== null)));
}

export async function getWarehouseGuidance(): Promise<WarehouseGuidance> {
  const result: unknown = await unwrap(await client.GET("/api/v3/inventory/warehouse-guidance"));
  if (!isWarehouseGuidance(result)) throw new ApiError("Warehouse guidance was incomplete. Refresh and retry.", 502);
  return result;
}

export async function saveWarehouseGuidanceSettings(request: SaveWarehouseGuidanceSettingsRequest) {
  const result = await unwrap(await client.POST("/api/v3/inventory/warehouse-guidance", {
    params: { header: mutationHeaders() }, body: request,
  }));
  if (result.outcome !== "saved" || typeof result.replayed !== "boolean"
    || !Number.isSafeInteger(result.revision) || result.revision !== request.expectedRevision + 1) {
    throw new ApiError("The server did not confirm the warehouse guidance settings. Retry the same request.", 502);
  }
  return result;
}

export async function markCycleCounted(request: MarkCycleCountedRequest) {
  const result = await unwrap(await client.POST("/api/v3/inventory/cycle-counts/mark", {
    params: { header: mutationHeaders() }, body: request,
  }));
  if (result.outcome !== "accepted" || typeof result.replayed !== "boolean" || !UUID.test(result.confirmationId)
    || result.section !== request.section || !CALENDAR_DATE.test(result.countedOn)) {
    throw new ApiError("The server did not confirm the cycle count. Retry the same request.", 502);
  }
  return result;
}

export async function saveCycleCountSchedule(request: SaveCycleCountScheduleRequest) {
  const result = await unwrap(await client.POST("/api/v3/inventory/cycle-counts/schedules", {
    params: { header: mutationHeaders() }, body: request,
  }));
  if (!["created", "updated", "retired", "re-enabled"].includes(result.outcome)
    || typeof result.replayed !== "boolean" || !isCycleCountSchedule(result.schedule)
    || result.schedule.section !== request.section || result.schedule.cadenceDays !== request.cadenceDays
    || result.schedule.enabled !== request.enabled) {
    throw new ApiError("The server did not confirm the cycle-count schedule. Retry the same request.", 502);
  }
  return result;
}

function isTimestamp(value: unknown): value is string {
  return typeof value === "string" && Number.isFinite(Date.parse(value));
}

function isSurplusLot(value: unknown): value is FreezerSurplusLot {
  return object(value) && UUID.test(String(value.id)) && INVENTORY_CODE.test(String(value.productCode))
    && typeof value.productionDate === "string" && CALENDAR_DATE.test(value.productionDate)
    && Number.isSafeInteger(value.totalCases) && Number(value.totalCases) >= 1 && Number(value.totalCases) <= 1_000_000
    && Number.isSafeInteger(value.remainingCases) && Number(value.remainingCases) >= 0
    && Number(value.remainingCases) <= Number(value.totalCases)
    && Number.isSafeInteger(value.revision) && Number(value.revision) >= 1 && isTimestamp(value.createdAt);
}

function isSurplusLedger(value: unknown): value is FreezerSurplusLedger {
  if (!object(value) || !Array.isArray(value.lots) || !value.lots.every(isSurplusLot)
    || !Array.isArray(value.runs) || !Array.isArray(value.scheduleRuns)
    || !Array.isArray(value.allocations) || !Array.isArray(value.events)) return false;
  const lotIds = new Set(value.lots.map((lot) => lot.id));
  const validRuns = value.runs.every((run) => object(run) && UUID.test(String(run.runId))
    && typeof run.label === "string" && run.label.length > 0 && INVENTORY_CODE.test(String(run.productCode))
    && isTimestamp(run.completedAt)
    && (run.decision === null || run.decision === "none" || run.decision === "stored")
    && (run.lotId === null || UUID.test(String(run.lotId)))
    && (run.decision === "stored" ? typeof run.lotId === "string" && lotIds.has(run.lotId) : run.lotId === null));
  const validScheduleRuns = value.scheduleRuns.every((run) => object(run) && UUID.test(String(run.runId))
    && typeof run.productionDate === "string" && CALENDAR_DATE.test(run.productionDate)
    && INVENTORY_CODE.test(String(run.productCode))
    && Number.isSafeInteger(run.targetCases) && Number(run.targetCases) >= 1
    && Number.isSafeInteger(run.carriedInCases) && Number(run.carriedInCases) >= 0
    && Number(run.carriedInCases) <= Number(run.targetCases)
    && Number.isSafeInteger(run.effectiveTargetCases)
    && run.effectiveTargetCases === Number(run.targetCases) - Number(run.carriedInCases));
  const validAllocations = value.allocations.every((allocation) => object(allocation)
    && UUID.test(String(allocation.id)) && UUID.test(String(allocation.lotId)) && lotIds.has(String(allocation.lotId))
    && typeof allocation.productionDate === "string" && CALENDAR_DATE.test(allocation.productionDate)
    && UUID.test(String(allocation.scheduleRunId))
    && Number.isSafeInteger(allocation.cases) && Number(allocation.cases) >= 1 && Number(allocation.cases) <= 1_000_000
    && isTimestamp(allocation.createdAt));
  const validEvents = value.events.every((event) => object(event) && UUID.test(String(event.id))
    && UUID.test(String(event.lotId)) && lotIds.has(String(event.lotId))
    && ["receipt", "allocation", "damage", "return", "correction"].includes(String(event.eventType))
    && Number.isSafeInteger(event.quantityDelta) && event.quantityDelta !== 0 && Math.abs(Number(event.quantityDelta)) <= 1_000_000
    && typeof event.reason === "string" && event.reason.trim().length >= 3 && event.reason.trim().length <= 500
    && (event.correctsEventId === null || UUID.test(String(event.correctsEventId)))
    && (event.eventType !== "correction" || event.correctsEventId !== null) && isTimestamp(event.createdAt));
  return validRuns && validScheduleRuns && validAllocations && validEvents;
}

export async function listFreezerSurplus(): Promise<FreezerSurplusLedger> {
  const result = await unwrap(await client.GET("/api/v3/inventory/freezer-surplus"));
  if (!isSurplusLedger(result)) throw new ApiError("The freezer surplus ledger was incomplete. Refresh and retry.", 502);
  return result;
}

export async function confirmFreezerSurplus(request: ConfirmFreezerSurplusRequest) {
  const result = await unwrap(await client.POST("/api/v3/inventory/freezer-surplus/confirm", {
    params: { header: mutationHeaders() }, body: request,
  }));
  const expectedDecision = request.cases === 0 ? "none" : "stored";
  if (result.outcome !== "accepted" || typeof result.replayed !== "boolean" || result.runId !== request.runId
    || result.cases !== request.cases || result.decision !== expectedDecision
    || (expectedDecision === "none" ? result.lotId !== null : !UUID.test(String(result.lotId)))) {
    throw new ApiError("The server did not confirm the freezer surplus decision. Retry the same request.", 502);
  }
  return result;
}

export async function allocateFreezerSurplus(request: AllocateFreezerSurplusRequest) {
  const result = await unwrap(await client.POST("/api/v3/inventory/freezer-surplus/allocations", {
    params: { header: mutationHeaders() }, body: request,
  }));
  if (result.outcome !== "accepted" || typeof result.replayed !== "boolean" || !UUID.test(String(result.allocationId))
    || result.lotId !== request.lotId || !Number.isSafeInteger(result.remainingCases) || Number(result.remainingCases) < 0
    || !Number.isSafeInteger(result.revision) || Number(result.revision) < 2
    || !Number.isSafeInteger(result.carriedInCases) || Number(result.carriedInCases) < request.cases
    || !Number.isSafeInteger(result.effectiveTargetCases) || Number(result.effectiveTargetCases) < 0) {
    throw new ApiError("The server did not confirm the freezer surplus allocation. Retry the same request.", 502);
  }
  return result;
}

export async function adjustFreezerSurplus(request: AdjustFreezerSurplusRequest) {
  const result = await unwrap(await client.POST("/api/v3/inventory/freezer-surplus/adjustments", {
    params: { header: mutationHeaders() }, body: request,
  }));
  if (result.outcome !== "accepted" || typeof result.replayed !== "boolean" || !UUID.test(String(result.eventId))
    || result.lotId !== request.lotId || !Number.isSafeInteger(result.remainingCases) || Number(result.remainingCases) < 0
    || !Number.isSafeInteger(result.revision) || Number(result.revision) < 2) {
    throw new ApiError("The server did not confirm the freezer surplus adjustment. Retry the same request.", 502);
  }
  return result;
}

export async function listInventoryWarehouses(): Promise<Warehouse[]> {
  const result = await unwrap(await client.GET("/api/v3/inventory/warehouses"));
  if (!Array.isArray(result.warehouses) || !result.warehouses.every(isWarehouse)) {
    throw new ApiError("The warehouse list was incomplete. Refresh and retry.", 502);
  }
  return result.warehouses;
}

export async function createInventoryWarehouse(request: CreateWarehouseRequest) {
  const result = await unwrap(await client.POST("/api/v3/inventory/warehouses", {
    params: { header: mutationHeaders() }, body: request,
  }));
  if (result.outcome !== "created" || typeof result.replayed !== "boolean" || !isWarehouseCreation(result.warehouse)) {
    throw new ApiError("The server did not return a complete warehouse confirmation. Retry the same request.", 502);
  }
  return result;
}

export async function setProductionWarehouse(request: SetProductionWarehouseRequest) {
  const result = await unwrap(await client.POST("/api/v3/inventory/production-warehouse", {
    params: { header: mutationHeaders() }, body: request,
  }));
  if (result.outcome !== "accepted" || typeof result.replayed !== "boolean"
    || !isWarehouse(result.warehouse) || result.warehouse.id !== request.warehouseId) {
    throw new ApiError("The server did not confirm the production warehouse. Retry the same request.", 502);
  }
  return result;
}

export async function listInventoryProducts(): Promise<InventoryProduct[]> {
  const result = await unwrap(await client.GET("/api/v3/inventory/products"));
  if (!Array.isArray(result.products) || !result.products.every(isInventoryProduct)) {
    throw new ApiError("The inventory product list was incomplete. Refresh and retry.", 502);
  }
  return result.products;
}

export async function listWarehouseStock(warehouseId: string): Promise<StockItem[]> {
  const result = await unwrap(await client.GET("/api/v3/inventory/stock", { params: { query: { warehouseId } } }));
  if (!Array.isArray(result.stock) || !result.stock.every(isStockItem)) {
    throw new ApiError("The warehouse stock was incomplete. Refresh and retry.", 502);
  }
  return result.stock;
}

export async function listInventoryMovements(
  warehouseId: string,
  cursor?: { occurredAt: string; id: string },
): Promise<InventoryMovementPage> {
  const result = await unwrap(await client.GET("/api/v3/inventory/movements", {
    params: { query: { warehouseId, limit: 50, ...(cursor ? { beforeAt: cursor.occurredAt, beforeId: cursor.id } : {}) } },
  }));
  const cursorValid = result.nextCursor === null || (object(result.nextCursor)
    && typeof result.nextCursor.occurredAt === "string" && UUID.test(String(result.nextCursor.id)));
  if (!Array.isArray(result.movements) || !result.movements.every(isInventoryMovement) || !cursorValid) {
    throw new ApiError("The movement history was incomplete. Refresh and retry.", 502);
  }
  return { movements: result.movements, nextCursor: result.nextCursor };
}

export async function recordInventoryMovement(request: InventoryMovementRequest) {
  const result = await unwrap(await client.POST("/api/v3/inventory/movements", {
    params: { header: mutationHeaders() }, body: request,
  }));
  if (result.outcome !== "accepted" || typeof result.replayed !== "boolean"
    || !UUID.test(result.movementId) || result.warehouseId !== request.warehouseId
    || result.productCode !== request.productCode || typeof result.quantity !== "string"
    || !INVENTORY_QUANTITY.test(result.quantity) || result.quantity.startsWith("-")
    || !Number.isSafeInteger(result.revision) || result.revision < 0) {
    throw new ApiError("The server did not confirm the inventory movement. Retry the same request.", 502);
  }
  return result;
}

export async function transferInventory(request: InventoryTransferRequest) {
  const result = await unwrap(await client.POST("/api/v3/inventory/transfers", {
    params: { header: mutationHeaders() }, body: request,
  }));
  if (result.outcome !== "accepted" || typeof result.replayed !== "boolean"
    || !UUID.test(result.transferId) || result.productCode !== request.productCode
    || result.quantity !== request.quantity
    || result.sourceWarehouseId !== request.sourceWarehouseId
    || result.targetWarehouseId !== request.targetWarehouseId
    || typeof result.sourceQuantity !== "string" || !INVENTORY_QUANTITY.test(result.sourceQuantity)
    || result.sourceQuantity.startsWith("-")
    || typeof result.targetQuantity !== "string" || !INVENTORY_QUANTITY.test(result.targetQuantity)
    || result.targetQuantity.startsWith("-")
    || !Number.isSafeInteger(result.sourceRevision) || result.sourceRevision < 0
    || !Number.isSafeInteger(result.targetRevision) || result.targetRevision < 0) {
    throw new ApiError("The server did not confirm the inventory transfer. Retry the same request.", 502);
  }
  return result;
}

export async function listOpeningCounts(): Promise<OpeningCountSummary[]> {
  const result = await unwrap(await client.GET("/api/v3/inventory/opening-counts", { params: { query: { limit: 50 } } }));
  if (!Array.isArray(result.counts) || !result.counts.every(isOpeningCountSummary)) {
    throw new ApiError("The physical-count history was incomplete. Refresh and retry.", 502);
  }
  return result.counts;
}

export async function stageOpeningCount(request: OpeningCountRequest): Promise<OpeningCount> {
  const result = await unwrap(await client.POST("/api/v3/inventory/opening-counts", {
    params: { header: mutationHeaders() }, body: request,
  }));
  if (result.outcome !== "staged" || !UUID.test(result.countId) || result.warehouseId !== request.warehouseId
    || !Number.isSafeInteger(result.rowCount) || typeof result.replayed !== "boolean"
    || !isOpeningCountRows(result.rows) || result.rows.length !== result.rowCount) {
    throw new ApiError("The server did not return a complete physical-count review. Retry the same request.", 502);
  }
  return result;
}

export async function getOpeningCount(countId: string): Promise<OpeningCountRecord> {
  const result = await unwrap(await client.GET("/api/v3/inventory/opening-counts/{countId}", {
    params: { path: { countId } },
  }));
  if (!isOpeningCountRecord(result.count) || result.count.id !== countId) {
    throw new ApiError("The stored physical count was incomplete. Reload history and retry.", 502);
  }
  return result.count;
}

export async function actOnOpeningCount(countId: string, action: "review" | "apply"): Promise<OpeningCountResult> {
  const path = action === "review"
    ? "/api/v3/inventory/opening-counts/{countId}/review"
    : "/api/v3/inventory/opening-counts/{countId}/apply";
  const result = await unwrap(await client.POST(path, {
    params: { path: { countId }, header: mutationHeaders() }, body: {},
  }));
  const expectedOutcome = action === "review" ? "reviewed" : "applied";
  if (result.outcome !== expectedOutcome || result.countId !== countId || !isOpeningCountResult(result)) {
    throw new ApiError("The server did not confirm the physical-count action. Retry the same request.", 502);
  }
  return result;
}
