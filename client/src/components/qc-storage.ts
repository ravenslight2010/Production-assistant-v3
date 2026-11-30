import {
  isQcDashboard,
  isQcPlanning,
  isQcReference,
  isQcTarget,
  type QcAllergenReviewRequest,
  type QcBrixCheckRequest,
  type QcCleaningRequest,
  type QcCleaningVerificationRequest,
  type QcComponentCheckRequest,
  type QcDashboard,
  type QcDateCodeCheckRequest,
  type QcLabelCheckRequest,
  type QcLotRequest,
  type QcPlanning,
  type QcPlanningListSaveRequest,
  type QcPlanningReviewRequest,
  type QcReference,
  type QcReferencePublishRequest,
  type QcReferenceStatusRequest,
  type QcSignOffRequest,
  type QcTarget,
  type QcTargetSaveRequest,
  type QcWeightCheckRequest,
} from "../api";

const CACHE_PREFIX = "fieldline:v3:qc-cache:";
const SELECTION_PREFIX = "fieldline:v3:qc-run:";
const PENDING_PREFIX = "fieldline:v3:qc-pending:";
const PLANNING_CACHE_PREFIX = "fieldline:v3:qc-planning-cache:";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface QcCache {
  dashboard: QcDashboard;
  targets: QcTarget[];
  references: QcReference[];
  nextReferenceCursor: string | null;
  cachedAt: string;
}

export type PendingQcCommand =
  | { channel: "lot"; request: QcLotRequest }
  | { channel: "weight-check"; request: QcWeightCheckRequest }
  | { channel: "brix-check"; request: QcBrixCheckRequest }
  | { channel: "component-check"; request: QcComponentCheckRequest }
  | { channel: "allergen-review"; request: QcAllergenReviewRequest }
  | { channel: "cleaning"; request: QcCleaningRequest }
  | { channel: "cleaning-verification"; recordId: string; request: QcCleaningVerificationRequest }
  | { channel: "sign-off"; runId: string; request: QcSignOffRequest }
  | { channel: "target"; request: QcTargetSaveRequest }
  | { channel: "reference"; request: QcReferencePublishRequest }
  | { channel: "reference-status"; referenceId: string; request: QcReferenceStatusRequest }
  | { channel: "label-check"; request: QcLabelCheckRequest }
  | { channel: "date-code-check"; request: QcDateCodeCheckRequest }
  | { channel: "planning"; request: QcPlanningListSaveRequest }
  | { channel: "planning-review"; request: QcPlanningReviewRequest };

export interface QcPlanningCache {
  planning: QcPlanning;
  cachedAt: string;
}

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function exactKeys(value: Record<string, unknown>, keys: string[]): boolean {
  const actual = Object.keys(value).sort();
  const expected = [...keys].sort();
  return actual.length === expected.length && actual.every((key, index) => key === expected[index]);
}

function text(value: unknown, maximum = 1000): value is string {
  return typeof value === "string" && value.length <= maximum;
}

function decimal(value: unknown, positive = false): value is string {
  return typeof value === "string" && /^(0|[1-9][0-9]{0,11})(\.[0-9]{1,6})?$/.test(value)
    && (!positive || Number(value) > 0);
}

function targetKey(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9][A-Za-z0-9._:-]{0,119}$/.test(value);
}

function componentKey(value: unknown, ingredientOnly = false): value is string {
  return typeof value === "string"
    && /^(recipe:(0|[1-9][0-9]{0,5}):ingredient:(0|[1-9][0-9]{0,5})|packaging:(0|[1-9][0-9]{0,5}))$/.test(value)
    && (!ingredientOnly || value.startsWith("recipe:"));
}

function validMeasurement(value: unknown, kind: "weight" | "brix"): boolean {
  if (!object(value) || !decimal(value.value, true) || !text(value.notes)
    || !(value.targetKey === null || targetKey(value.targetKey))) return false;
  if (kind === "brix") {
    return value.phase === null && value.unit === "brix" && Number(value.value) <= 100;
  }
  return ["pre-run", "30-minute"].includes(String(value.phase))
    && ["g", "kg", "oz", "lb"].includes(String(value.unit));
}

function validPending(value: unknown): value is PendingQcCommand {
  if (!object(value) || !["lot", "weight-check", "brix-check", "component-check", "allergen-review",
    "cleaning", "cleaning-verification", "sign-off", "target", "reference", "reference-status",
    "label-check", "date-code-check", "planning", "planning-review"].includes(String(value.channel))
    || !object(value.request) || !UUID.test(String(value.request.requestId))) return false;
  const request = value.request;
  if (value.channel === "planning-review") {
    return exactKeys(value, ["channel", "request"])
      && exactKeys(request, ["requestId", "listId", "itemId", "expectedRevision", "details"])
      && UUID.test(String(request.listId)) && UUID.test(String(request.itemId))
      && Number.isSafeInteger(request.expectedRevision) && Number(request.expectedRevision) >= 1
      && object(request.details) && exactKeys(request.details, ["state", "notes"])
      && ["pending", "reviewed", "needs-attention"].includes(String(request.details.state))
      && text(request.details.notes);
  }
  if (value.channel === "planning") {
    if (!exactKeys(value, ["channel", "request"])
      || !exactKeys(request, ["requestId", "listId", "expectedRevision", "details"])
      || !UUID.test(String(request.listId)) || !Number.isSafeInteger(request.expectedRevision)
      || Number(request.expectedRevision) < 0 || !object(request.details)
      || !exactKeys(request.details, ["productionDate", "kind", "notes", "items"])
      || typeof request.details.productionDate !== "string"
      || !/^\d{4}-\d{2}-\d{2}$/u.test(request.details.productionDate)
      || !["label", "date-code"].includes(String(request.details.kind)) || !text(request.details.notes)
      || !Array.isArray(request.details.items) || request.details.items.length > 200) return false;
    const itemIds = new Set<string>();
    const sources = new Set<string>();
    return request.details.items.every((item) => {
      if (!object(item) || !exactKeys(item, ["itemId", "sourceKind", "scheduleRunId", "recipeCode", "importId", "notes"])
        || !UUID.test(String(item.itemId)) || !["applied-recipe", "committed-import"].includes(String(item.sourceKind))
        || !text(item.notes)) return false;
      const source = item.sourceKind === "applied-recipe"
        ? UUID.test(String(item.scheduleRunId)) && typeof item.recipeCode === "string" && item.importId === null
        : item.scheduleRunId === null && item.recipeCode === null && UUID.test(String(item.importId));
      const sourceKey = item.sourceKind === "applied-recipe"
        ? `${String(item.scheduleRunId).toLowerCase()}:${String(item.recipeCode).toLowerCase()}`
        : String(item.importId).toLowerCase();
      if (!source || itemIds.has(String(item.itemId).toLowerCase()) || sources.has(sourceKey)) return false;
      itemIds.add(String(item.itemId).toLowerCase());
      sources.add(sourceKey);
      return true;
    });
  }
  if (value.channel === "reference") {
    return exactKeys(value, ["channel", "request"])
      && exactKeys(request, ["requestId", "referenceId", "expectedRevision", "details"])
      && UUID.test(String(request.referenceId)) && Number.isSafeInteger(request.expectedRevision)
      && Number(request.expectedRevision) >= 0 && object(request.details)
      && exactKeys(request.details, ["kind", "subject", "text"])
      && ["label", "date-code"].includes(String(request.details.kind))
      && text(request.details.subject, 160) && request.details.subject.trim().length > 0
      && text(request.details.text) && request.details.text.trim().length > 0;
  }
  if (value.channel === "reference-status") {
    return exactKeys(value, ["channel", "referenceId", "request"]) && UUID.test(String(value.referenceId))
      && exactKeys(request, ["requestId", "expectedRevision", "status"])
      && Number.isSafeInteger(request.expectedRevision) && Number(request.expectedRevision) >= 1
      && ["active", "withdrawn"].includes(String(request.status));
  }
  if (value.channel === "label-check" || value.channel === "date-code-check") {
    return exactKeys(value, ["channel", "request"])
      && exactKeys(request, ["requestId", "runId", "details"]) && UUID.test(String(request.runId))
      && object(request.details) && exactKeys(request.details,
        ["subject", "observedText", "referenceId", "expectedReferenceRevision", "notes"])
      && text(request.details.subject, 160) && request.details.subject.trim().length > 0
      && text(request.details.observedText) && request.details.observedText.trim().length > 0
      && (request.details.referenceId === null || UUID.test(String(request.details.referenceId)))
      && (request.details.expectedReferenceRevision === null
        || (Number.isSafeInteger(request.details.expectedReferenceRevision)
          && Number(request.details.expectedReferenceRevision) >= 1))
      && text(request.details.notes);
  }
  if (value.channel === "target") {
    return targetKey(request.targetKey) && Number.isSafeInteger(request.expectedRevision)
      && Number(request.expectedRevision) >= 0 && object(request.details)
      && ["weight", "brix"].includes(String(request.details.kind))
      && ["g", "kg", "oz", "lb", "brix"].includes(String(request.details.unit))
      && (request.details.minimum === null || decimal(request.details.minimum))
      && (request.details.maximum === null || decimal(request.details.maximum))
      && (request.details.minimum !== null || request.details.maximum !== null)
      && typeof request.details.active === "boolean";
  }
  if (value.channel === "cleaning-verification") {
    return UUID.test(String(value.recordId)) && object(request.details)
      && ["verified", "not-verified"].includes(String(request.details.status)) && text(request.details.notes);
  }
  if (value.channel === "sign-off") {
    return UUID.test(String(value.runId)) && typeof request.expectedHighWaterMark === "string"
      && /^(0|[1-9][0-9]{0,15})$/.test(request.expectedHighWaterMark)
      && BigInt(request.expectedHighWaterMark) <= 9007199254740991n;
  }
  if (!UUID.test(String(request.runId)) || !object(request.details)) return false;
  if (value.channel === "lot") {
    return typeof request.details.productCode === "string"
      && /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(request.details.productCode)
      && text(request.details.lotNumber, 120) && request.details.lotNumber.trim().length > 0
      && text(request.details.notes);
  }
  if (value.channel === "component-check") {
    return componentKey(request.details.componentKey)
      && ["present", "absent", "unknown"].includes(String(request.details.presence)) && text(request.details.notes);
  }
  if (value.channel === "allergen-review") {
    return componentKey(request.details.componentKey, true)
      && ["staged", "not-staged", "unknown"].includes(String(request.details.stagingStatus)) && text(request.details.notes);
  }
  if (value.channel === "cleaning") {
    return text(request.details.area, 120) && request.details.area.trim().length > 0
      && ["cleaned", "not-cleaned", "unknown"].includes(String(request.details.status)) && text(request.details.notes);
  }
  return validMeasurement(request.details, value.channel === "weight-check" ? "weight" : "brix");
}

export function readQcCache(userId: string, runId: string): QcCache | null {
  const key = `${CACHE_PREFIX}${userId}:${runId}`;
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? "null") as Partial<QcCache> | null;
    if (!value || typeof value.cachedAt !== "string" || !Number.isFinite(Date.parse(value.cachedAt))
      || !isQcDashboard(value.dashboard, runId) || !Array.isArray(value.targets)
      || !value.targets.every(isQcTarget) || !Array.isArray(value.references)
      || !value.references.every(isQcReference)
      || !(value.nextReferenceCursor === null || (typeof value.nextReferenceCursor === "string"
        && /^[A-Za-z0-9_-]+\.[0-9a-f-]{36}$/i.test(value.nextReferenceCursor)))) return null;
    return value as QcCache;
  } catch {
    try { localStorage.removeItem(key); } catch { /* Storage remains unavailable. */ }
    return null;
  }
}

export function writeQcCache(userId: string, dashboard: QcDashboard, targets: QcTarget[],
  references: QcReference[], nextReferenceCursor: string | null): string {
  const cachedAt = new Date().toISOString();
  localStorage.setItem(`${CACHE_PREFIX}${userId}:${dashboard.run.id}`, JSON.stringify({
    dashboard, targets, references, nextReferenceCursor, cachedAt,
  } satisfies QcCache));
  return cachedAt;
}

export function readQcPlanningCache(userId: string, productionDate: string): QcPlanningCache | null {
  const key = `${PLANNING_CACHE_PREFIX}${userId}:${productionDate}`;
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
    if (!object(value) || typeof value.cachedAt !== "string" || !Number.isFinite(Date.parse(value.cachedAt))
      || !isQcPlanning(value.planning) || value.planning.productionDate !== productionDate) return null;
    return { planning: value.planning, cachedAt: value.cachedAt };
  } catch {
    try { localStorage.removeItem(key); } catch { /* Storage remains unavailable. */ }
    return null;
  }
}

export function writeQcPlanningCache(userId: string, planning: QcPlanning): string {
  const cachedAt = new Date().toISOString();
  localStorage.setItem(`${PLANNING_CACHE_PREFIX}${userId}:${planning.productionDate}`, JSON.stringify({
    planning, cachedAt,
  } satisfies QcPlanningCache));
  return cachedAt;
}

export function readQcSelection(userId: string): string | null {
  try {
    const value = localStorage.getItem(`${SELECTION_PREFIX}${userId}`);
    return value && UUID.test(value) ? value : null;
  } catch {
    return null;
  }
}

export function writeQcSelection(userId: string, runId: string): void {
  localStorage.setItem(`${SELECTION_PREFIX}${userId}`, runId);
}

export function readPendingQcCommand(userId: string): PendingQcCommand | null {
  const key = `${PENDING_PREFIX}${userId}`;
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(key) ?? "null");
    if (!validPending(value)) return null;
    return value;
  } catch {
    try { sessionStorage.removeItem(key); } catch { /* Storage remains unavailable. */ }
    return null;
  }
}

export function writePendingQcCommand(userId: string, pending: PendingQcCommand): void {
  sessionStorage.setItem(`${PENDING_PREFIX}${userId}`, JSON.stringify(pending));
}

export function clearPendingQcCommand(userId: string): void {
  sessionStorage.removeItem(PENDING_PREFIX + userId);
}
