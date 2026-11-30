import { createHash } from "node:crypto";
import {
  evaluateQcLiteral, evaluateQcMeasurement, hasNewQcEvidenceSinceSignOff,
  normalizeQcLiteral, QC_WEIGHT_UNITS,
} from "./qc-domain.mjs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;
const CODE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/u;
const TARGET_KEY = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,119}$/u;
const DECIMAL = /^(0|[1-9][0-9]{0,11})(\.[0-9]{1,6})?$/u;
const MEASUREMENT = /^(0|[1-9][0-9]{0,5})(\.[0-9]{1,6})?$/u;
const CONTROL = /[\u0000-\u001f\u007f]/u;
const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/u;
const DATE = /^\d{4}-\d{2}-\d{2}$/u;
const HIGH_WATER_MARK = /^(0|[1-9][0-9]{0,15})$/u;
const COMPONENT_KEY = /^(recipe:(0|[1-9][0-9]{0,5}):ingredient:(0|[1-9][0-9]{0,5})|packaging:(0|[1-9][0-9]{0,5}))$/u;
const ALLERGENS = new Set(["milk", "eggs", "fish", "crustacean shellfish", "tree nuts", "peanuts", "wheat", "soybeans", "sesame"]);

const SQL = {
  dashboard: "SELECT v3.get_qc_run_dashboard($1::uuid, $2::uuid) AS result",
  targets: "SELECT v3.get_qc_targets($1::uuid) AS result",
  references: "SELECT v3.list_qc_references($1::uuid, $2::jsonb, $3::text) AS result",
  reference: "SELECT v3.publish_qc_reference($1::uuid, $2::text, $3::text, $4::uuid, $5::bigint, $6::jsonb) AS result",
  referenceStatus: "SELECT v3.set_qc_reference_status($1::uuid, $2::text, $3::text, $4::uuid, $5::bigint, $6::text) AS result",
  lot: "SELECT v3.record_qc_lot($1::uuid, $2::text, $3::text, $4::uuid, $5::jsonb) AS result",
  "weight-check": "SELECT v3.record_qc_weight_check($1::uuid, $2::text, $3::text, $4::uuid, $5::jsonb) AS result",
  "brix-check": "SELECT v3.record_qc_brix_check($1::uuid, $2::text, $3::text, $4::uuid, $5::jsonb) AS result",
  "label-check": "SELECT v3.record_qc_label_check($1::uuid, $2::text, $3::text, $4::uuid, $5::jsonb) AS result",
  "date-code-check": "SELECT v3.record_qc_date_code_check($1::uuid, $2::text, $3::text, $4::uuid, $5::jsonb) AS result",
  "component-check": "SELECT v3.record_qc_component_check($1::uuid, $2::text, $3::text, $4::uuid, $5::jsonb) AS result",
  "allergen-review": "SELECT v3.record_qc_allergen_review($1::uuid, $2::text, $3::text, $4::uuid, $5::jsonb) AS result",
  cleaning: "SELECT v3.record_qc_cleaning($1::uuid, $2::text, $3::text, $4::uuid, $5::jsonb) AS result",
  verification: "SELECT v3.verify_qc_cleaning($1::uuid, $2::text, $3::text, $4::uuid, $5::jsonb) AS result",
  signOff: "SELECT v3.sign_off_qc_run($1::uuid, $2::text, $3::text, $4::uuid, $5::bigint) AS result",
  target: "SELECT v3.save_qc_target($1::uuid, $2::text, $3::text, $4::text, $5::bigint, $6::jsonb) AS result",
  planning: "SELECT v3.get_qc_planning($1::uuid, $2::date) AS result",
  planningReview: "SELECT v3.list_qc_planning_review($1::uuid, $2::date, $3::text, $4::text, $5::text) AS result",
  planningList: "SELECT v3.save_qc_planning_list($1::uuid, $2::text, $3::text, $4::uuid, $5::bigint, $6::jsonb) AS result",
  planningItemReview: "SELECT v3.review_qc_planning_item($1::uuid, $2::text, $3::text, $4::uuid, $5::uuid, $6::bigint, $7::jsonb) AS result",
};

export class QcServiceError extends Error {
  constructor(code, message, status) {
    super(message);
    this.name = "QcServiceError";
    this.code = code;
    this.status = status;
  }
}

function invalid(message) {
  return new QcServiceError("INVALID_REQUEST", message, 400);
}

function exactKeys(value, keys) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw invalid("Enter a valid QC request.");
  const actual = Object.keys(value).sort();
  const expected = [...keys].sort();
  if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index])) {
    throw invalid("The QC request contains missing or unsupported fields.");
  }
}

function uuid(value, name, status = 400) {
  if (typeof value !== "string" || !UUID.test(value)) {
    throw new QcServiceError("INVALID_ID", `${name} must be a UUID.`, status);
  }
  return value.toLowerCase();
}

function identity(auth, capability) {
  if (auth?.verified !== true) throw new QcServiceError("UNAUTHENTICATED", "Sign in to access QC.", 401);
  if (!Array.isArray(auth.capabilities) || !auth.capabilities.includes(capability)) {
    throw new QcServiceError("FORBIDDEN", capability === "manage-qc"
      ? "A QC manager must complete this review."
      : "Your role does not include QC recording.", 403);
  }
  return {
    actorId: uuid(auth.actorId, "actorId", 401),
    facilityId: uuid(auth.facilityId, "facilityId", 401),
  };
}

function text(value, name, max, { allowEmpty = false } = {}) {
  if (typeof value !== "string" || CONTROL.test(value)) throw invalid(`${name} contains invalid characters.`);
  const normalized = value.trim();
  if ((!allowEmpty && normalized.length < 1) || normalized.length > max) {
    throw invalid(`${name} must be ${allowEmpty ? "at most" : "from 1 to"} ${max} characters.`);
  }
  return normalized;
}

function targetKey(value) {
  if (value === null) return null;
  if (typeof value !== "string" || !TARGET_KEY.test(value)) throw invalid("Choose a valid reviewed target key.");
  return value;
}

function decimal(value, name, { measurement = false } = {}) {
  if (typeof value !== "string" || !(measurement ? MEASUREMENT : DECIMAL).test(value)) {
    throw invalid(`${name} must be a non-negative decimal with up to six decimal places.`);
  }
  return value;
}

function normalizeLot(details) {
  exactKeys(details, ["productCode", "lotNumber", "notes"]);
  if (!CODE.test(details.productCode)) throw invalid("Enter a valid component product code.");
  return {
    productCode: details.productCode,
    lotNumber: text(details.lotNumber, "Lot number", 120),
    notes: text(details.notes, "Notes", 1000, { allowEmpty: true }),
  };
}

function normalizeMeasurement(kind, details) {
  exactKeys(details, ["phase", "value", "unit", "targetKey", "notes"]);
  if (kind === "weight-check" && !["pre-run", "30-minute"].includes(details.phase)) {
    throw invalid("Choose pre-run or 30-minute weight check.");
  }
  if (kind === "brix-check" && details.phase !== null) throw invalid("Brix checks do not have a weight-check phase.");
  if (kind === "weight-check" && !QC_WEIGHT_UNITS.includes(details.unit)) throw invalid("Choose a supported weight unit.");
  if (kind === "brix-check" && details.unit !== "brix") throw invalid("Brix checks must use the brix unit.");
  const value = decimal(details.value, "Observed value", { measurement: true });
  if (Number(value) <= 0 || (kind === "brix-check" && Number(value) > 100)) {
    throw invalid(kind === "brix-check" ? "Brix must be greater than 0 and at most 100." : "Weight must be greater than zero.");
  }
  return {
    phase: kind === "weight-check" ? details.phase : null,
    value,
    unit: details.unit,
    targetKey: targetKey(details.targetKey),
    notes: text(details.notes, "Notes", 1000, { allowEmpty: true }),
  };
}

function normalizeComponentCheck(details) {
  exactKeys(details, ["componentKey", "presence", "notes"]);
  if (typeof details.componentKey !== "string" || !COMPONENT_KEY.test(details.componentKey)) {
    throw invalid("Choose an effective run component.");
  }
  if (!["present", "absent", "unknown"].includes(details.presence)) {
    throw invalid("Choose present, absent, or unknown / not checked.");
  }
  return {
    componentKey: details.componentKey,
    presence: details.presence,
    notes: text(details.notes, "Notes", 1000, { allowEmpty: true }),
  };
}

function normalizeAllergenReview(details) {
  exactKeys(details, ["componentKey", "stagingStatus", "notes"]);
  if (typeof details.componentKey !== "string" || !COMPONENT_KEY.test(details.componentKey)
    || !details.componentKey.startsWith("recipe:")) {
    throw invalid("Choose an effective ingredient component.");
  }
  if (!["staged", "not-staged", "unknown"].includes(details.stagingStatus)) {
    throw invalid("Choose staged, not staged, or unknown / not checked.");
  }
  return {
    componentKey: details.componentKey,
    stagingStatus: details.stagingStatus,
    notes: text(details.notes, "Notes", 1000, { allowEmpty: true }),
  };
}

function normalizeCleaning(details) {
  exactKeys(details, ["area", "status", "notes"]);
  if (!["cleaned", "not-cleaned", "unknown"].includes(details.status)) {
    throw invalid("Choose cleaned, not cleaned, or unknown / not checked.");
  }
  return {
    area: text(details.area, "Cleaning area or equipment", 120),
    status: details.status,
    notes: text(details.notes, "Notes", 1000, { allowEmpty: true }),
  };
}

function normalizeVerification(details) {
  exactKeys(details, ["status", "notes"]);
  if (!["verified", "not-verified"].includes(details.status)) {
    throw invalid("Choose verified or not verified.");
  }
  return { status: details.status, notes: text(details.notes, "Notes", 1000, { allowEmpty: true }) };
}

function highWaterMark(value) {
  if (typeof value !== "string" || !HIGH_WATER_MARK.test(value) || BigInt(value) > 9007199254740991n) {
    throw invalid("The QC high-water mark is invalid. Refresh the run and try again.");
  }
  return value;
}

function literalText(value, name, max) {
  if (typeof value !== "string" || CONTROL.test(value)) throw invalid(`${name} contains invalid characters.`);
  const normalized = normalizeQcLiteral(value);
  if (normalized.length < 1 || normalized.length > max) throw invalid(`${name} must be from 1 to ${max} characters.`);
  return normalized;
}

function normalizeReference(details) {
  exactKeys(details, ["kind", "subject", "text"]);
  if (!["label", "date-code"].includes(details.kind)) throw invalid("Choose a label or date-code reference.");
  return {
    kind: details.kind,
    subject: literalText(details.subject, "Reference subject", 160),
    text: literalText(details.text, "Exact reference text", 1000),
  };
}

function normalizeLiteralCheck(details) {
  exactKeys(details, ["subject", "observedText", "referenceId", "expectedReferenceRevision", "notes"]);
  const referenceId = details.referenceId === null ? null : uuid(details.referenceId, "referenceId");
  const revision = details.expectedReferenceRevision;
  if (revision !== null && (!Number.isSafeInteger(revision) || revision < 1)) {
    throw invalid("Expected reference revision must be a positive integer or null.");
  }
  return {
    subject: literalText(details.subject, "Check subject", 160),
    observedText: literalText(details.observedText, "Observed text", 1000),
    referenceId,
    expectedReferenceRevision: revision,
    notes: text(details.notes, "Notes", 1000, { allowEmpty: true }),
  };
}

function normalizeReferenceFilters(filters) {
  if (filters === undefined) filters = {};
  if (!filters || typeof filters !== "object" || Array.isArray(filters)
    || Object.keys(filters).some((key) => !["kind", "status", "query"].includes(key))) {
    throw invalid("The QC reference filters are invalid.");
  }
  const kind = filters.kind ?? null;
  const status = filters.status ?? null;
  if (kind !== null && !["label", "date-code"].includes(kind)) throw invalid("Reference kind filter is invalid.");
  if (status !== null && !["active", "withdrawn"].includes(status)) throw invalid("Reference status filter is invalid.");
  const query = filters.query == null || filters.query === "" ? null
    : literalText(filters.query, "Reference search", 160);
  return { kind, status, query };
}

function referenceCursor(value) {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]+\.[0-9a-f-]{36}$/u.test(value) || value.length > 600) {
    throw invalid("Reference cursor is invalid.");
  }
  return value;
}

function isPlanningDate(value) {
  if (typeof value !== "string" || !DATE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function planningDate(value) {
  if (!isPlanningDate(value)) throw invalid("Enter a valid QC planning production date.");
  return value;
}

function normalizePlanningList(details) {
  exactKeys(details, ["productionDate", "kind", "notes", "items"]);
  if (!["label", "date-code"].includes(details.kind)) throw invalid("Choose a label or date-code planning list.");
  if (!Array.isArray(details.items) || details.items.length > 200) {
    throw invalid("A QC planning list must contain at most 200 items.");
  }
  const itemIds = new Set();
  const sourceKeys = new Set();
  const items = details.items.map((item) => {
    exactKeys(item, ["itemId", "sourceKind", "scheduleRunId", "recipeCode", "importId", "notes"]);
    const itemId = uuid(item.itemId, "itemId");
    if (itemIds.has(itemId)) throw invalid("QC planning item IDs cannot repeat.");
    itemIds.add(itemId);
    const base = { itemId, sourceKind: item.sourceKind, notes: text(item.notes, "Item notes", 1000, { allowEmpty: true }) };
    if (item.sourceKind === "applied-recipe") {
      if (item.importId !== null || typeof item.recipeCode !== "string" || !CODE.test(item.recipeCode)) {
        throw invalid("Choose an applied schedule recipe.");
      }
      const scheduleRunId = uuid(item.scheduleRunId, "scheduleRunId");
      const sourceKey = `${scheduleRunId}:${item.recipeCode.toLowerCase()}`;
      if (sourceKeys.has(sourceKey)) throw invalid("Each applied recipe can appear only once in a planning list.");
      sourceKeys.add(sourceKey);
      return { ...base, scheduleRunId, recipeCode: item.recipeCode, importId: null };
    }
    if (item.sourceKind === "committed-import") {
      if (item.scheduleRunId !== null || item.recipeCode !== null) {
        throw invalid("Choose a committed schedule import aggregate.");
      }
      const importId = uuid(item.importId, "importId");
      if (sourceKeys.has(importId)) throw invalid("Each committed import can appear only once in a planning list.");
      sourceKeys.add(importId);
      return { ...base, scheduleRunId: null, recipeCode: null, importId };
    }
    throw invalid("Choose an applied recipe or committed import.");
  });
  return {
    productionDate: planningDate(details.productionDate), kind: details.kind,
    notes: text(details.notes, "List notes", 1000, { allowEmpty: true }), items,
  };
}

function normalizePlanningReview(details) {
  exactKeys(details, ["state", "notes"]);
  if (!["pending", "reviewed", "needs-attention"].includes(details.state)) {
    throw invalid("Choose pending, reviewed, or needs attention.");
  }
  return { state: details.state, notes: text(details.notes, "Review notes", 1000, { allowEmpty: true }) };
}

function normalizePlanningFilters(filters) {
  exactKeys(filters, ["productionDate", "kind", "state", "query"]);
  const kind = filters.kind ?? null;
  const state = filters.state ?? null;
  if (kind !== null && !["label", "date-code"].includes(kind)) throw invalid("Planning kind filter is invalid.");
  if (state !== null && !["pending", "reviewed", "needs-attention"].includes(state)) {
    throw invalid("Planning review-state filter is invalid.");
  }
  const query = filters.query === null || filters.query === undefined
    || (typeof filters.query === "string" && filters.query.trim() === "") ? null
    : text(filters.query, "Planning search", 160);
  return { productionDate: planningDate(filters.productionDate), kind, state, query };
}

function normalizeTarget(details) {
  exactKeys(details, ["kind", "unit", "minimum", "maximum", "active"]);
  if (!["weight", "brix"].includes(details.kind)) throw invalid("Choose a weight or Brix target.");
  if (details.kind === "weight" && !QC_WEIGHT_UNITS.includes(details.unit)) throw invalid("Choose a supported weight unit.");
  if (details.kind === "brix" && details.unit !== "brix") throw invalid("Brix targets must use the brix unit.");
  if (typeof details.active !== "boolean") throw invalid("Target status must be active or inactive.");
  const minimum = details.minimum === null ? null : decimal(details.minimum, "Minimum");
  const maximum = details.maximum === null ? null : decimal(details.maximum, "Maximum");
  if (minimum === null && maximum === null) throw invalid("Enter at least one reviewed target bound.");
  if (minimum !== null && maximum !== null && Number(minimum) > Number(maximum)) {
    throw invalid("Maximum must be greater than or equal to minimum.");
  }
  if (details.kind === "brix" && [minimum, maximum].some((bound) => bound !== null && Number(bound) > 100)) {
    throw invalid("Brix target bounds cannot exceed 100.");
  }
  return { kind: details.kind, unit: details.unit, minimum, maximum, active: details.active };
}

function hashRequest(value) {
  return createHash("sha256").update(JSON.stringify(value), "utf8").digest("hex");
}

function storageError(error) {
  switch (error?.code) {
    case "P0002": return new QcServiceError("NOT_FOUND", "That QC run or record is no longer available.", 404);
    case "42501": return new QcServiceError("FORBIDDEN", "Your role cannot complete this QC action.", 403);
    case "P2002": return new QcServiceError("IDEMPOTENCY_CONFLICT", "This request ID was already used for different QC details.", 409);
    case "22007":
    case "22023":
    case "22P02":
    case "23514": return new QcServiceError("INVALID_REQUEST", "The QC values are invalid. Review them and try again.", 400);
    case "23505":
    case "40001":
    case "55000": return new QcServiceError("CONFLICT", "QC state changed. Refresh and review it again.", 409);
    default: return error;
  }
}

function validTarget(value) {
  return value && typeof value === "object" && !Array.isArray(value)
    && TARGET_KEY.test(value.targetKey)
    && ["weight", "brix"].includes(value.kind)
    && (value.kind === "weight" ? QC_WEIGHT_UNITS.includes(value.unit) : value.unit === "brix")
    && (value.minimum === null || (typeof value.minimum === "string" && DECIMAL.test(value.minimum)))
    && (value.maximum === null || (typeof value.maximum === "string" && DECIMAL.test(value.maximum)))
    && (value.minimum !== null || value.maximum !== null)
    && typeof value.active === "boolean"
    && Number.isSafeInteger(value.revision) && value.revision >= 1
    && UUID.test(value.updatedBy) && TIMESTAMP.test(value.updatedAt);
}

function sameKeys(value, keys) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const actual = Object.keys(value).sort();
  const expected = [...keys].sort();
  return actual.length === expected.length && actual.every((key, index) => key === expected[index]);
}

function nullableText(value, max = 200) {
  return value === null || (typeof value === "string" && value.length <= max && !CONTROL.test(value));
}

function validComponent(value) {
  return sameKeys(value, ["componentKey", "componentType", "recipeCode", "recipeName", "stationKey",
    "productId", "productCode", "productName", "quantity", "unit"])
    && COMPONENT_KEY.test(value.componentKey) && ["ingredient", "packaging"].includes(value.componentType)
    && nullableText(value.recipeCode) && nullableText(value.recipeName) && nullableText(value.stationKey, 100)
    && (value.productId === null || UUID.test(value.productId)) && nullableText(value.productCode, 80)
    && typeof value.productName === "string" && value.productName.length > 0 && value.productName.length <= 200
    && !CONTROL.test(value.productName) && nullableText(value.quantity, 40) && nullableText(value.unit, 40)
    && (value.componentType === "ingredient"
      ? value.componentKey.startsWith("recipe:") : value.componentKey.startsWith("packaging:"));
}

function validComponentSnapshot(value) {
  return sameKeys(value, ["productionDate", "source", "overlayRevision", "planCode", "planName"])
    && DATE.test(value.productionDate) && ["effective-plan", "completed-run"].includes(value.source)
    && Number.isSafeInteger(value.overlayRevision) && value.overlayRevision >= 0
    && nullableText(value.planCode) && nullableText(value.planName);
}

function validAllergenMapping(value) {
  if (!sameKeys(value, ["componentKey", "productCode", "status", "allergens"])
    || !COMPONENT_KEY.test(value.componentKey) || !nullableText(value.productCode, 80)
    || !["reviewed", "reviewed-empty", "unreviewed", "unavailable", "invalid-mapping"].includes(value.status)
    || !Array.isArray(value.allergens) || value.allergens.some((item) => typeof item !== "string" || !ALLERGENS.has(item))
    || new Set(value.allergens).size !== value.allergens.length) return false;
  if (value.status === "reviewed") return typeof value.productCode === "string" && value.allergens.length > 0;
  if (value.status === "reviewed-empty") return typeof value.productCode === "string" && value.allergens.length === 0;
  return value.allergens.length === 0;
}

function validSignOff(value) {
  return value === null || (sameKeys(value, ["recordId", "actorId", "highWaterMark", "signedAt"])
    && UUID.test(value.recordId) && UUID.test(value.actorId)
    && HIGH_WATER_MARK.test(value.highWaterMark) && BigInt(value.highWaterMark) <= 9007199254740991n
    && TIMESTAMP.test(value.signedAt));
}

function normalizedDetailsMatch(details, normalized) {
  return Object.entries(normalized).every(([key, expected]) =>
    JSON.stringify(details[key]) === JSON.stringify(expected));
}

function validReferenceVersion(value) {
  if (!sameKeys(value, ["referenceId", "kind", "subject", "text", "revision", "status", "updatedBy", "updatedAt"])
    || !UUID.test(value.referenceId) || !["label", "date-code"].includes(value.kind)
    || !["active", "withdrawn"].includes(value.status) || !Number.isSafeInteger(value.revision)
    || value.revision < 1 || !UUID.test(value.updatedBy) || !TIMESTAMP.test(value.updatedAt)) return false;
  try {
    return value.subject === literalText(value.subject, "Reference subject", 160)
      && value.text === literalText(value.text, "Reference text", 1000);
  } catch {
    return false;
  }
}

function validReference(value) {
  if (!sameKeys(value, ["referenceId", "kind", "subject", "text", "revision", "status", "updatedBy", "updatedAt",
    "createdBy", "createdAt", "versions"])) return false;
  const current = Object.fromEntries(
    ["referenceId", "kind", "subject", "text", "revision", "status", "updatedBy", "updatedAt"]
      .map((key) => [key, value[key]]));
  return validReferenceVersion(current)
    && UUID.test(value.createdBy) && TIMESTAMP.test(value.createdAt) && value.createdAt <= value.updatedAt
    && Array.isArray(value.versions) && value.versions.length >= 1 && value.versions.every(validReferenceVersion)
    && value.versions.every((version, index) => version.referenceId === value.referenceId
      && version.kind === value.kind && version.subject === value.subject
      && (index === 0 || version.revision < value.versions[index - 1].revision))
    && value.versions[0].revision === value.revision
    && Object.entries(current).every(([key, currentValue]) => value.versions[0][key] === currentValue);
}

function validReferences(value) {
  return sameKeys(value, ["references", "nextCursor"]) && Array.isArray(value.references)
    && value.references.length <= 50 && value.references.every(validReference)
    && (value.nextCursor === null || (typeof value.nextCursor === "string"
      && /^[A-Za-z0-9_-]+\.[0-9a-f-]{36}$/u.test(value.nextCursor)));
}

function validReferenceMutation(value, referenceId) {
  return value && typeof value.replayed === "boolean"
    && validReferences({ references: value.references, nextCursor: value.nextCursor })
    && ((value.outcome === "accepted"
      && sameKeys(value, ["outcome", "replayed", "reference", "references", "nextCursor"])
      && validReference(value.reference) && value.reference.referenceId === referenceId)
      || (value.outcome === "conflict" && value.replayed === false
        && sameKeys(value, ["outcome", "replayed", "references", "nextCursor"])));
}

function validRecord(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)
    || !UUID.test(value.recordId) || !/^[1-9][0-9]*$/u.test(value.sequence)
    || (value.runId !== null && !UUID.test(value.runId))
    || !["lot", "weight-check", "brix-check", "target-set", "component-check", "allergen-review",
      "cleaning", "cleaning-verification", "sign-off", "reference-published", "reference-status",
      "label-check", "date-code-check"].includes(value.kind)
    || !UUID.test(value.actorId)
    || (value.relatedRecordId !== null && !UUID.test(value.relatedRecordId))
    || !TIMESTAMP.test(value.recordedAt)
    || !value.details || typeof value.details !== "object" || Array.isArray(value.details)) return false;
  try {
    if (value.kind === "lot") {
      return value.relatedRecordId === null && normalizedDetailsMatch(value.details, normalizeLot(value.details));
    }
    if (value.kind === "target-set") {
      return value.runId === null && value.relatedRecordId === null && TARGET_KEY.test(value.details.targetKey)
        && Number.isSafeInteger(value.details.revision) && value.details.revision >= 1;
    }
    if (value.kind === "reference-published" || value.kind === "reference-status") {
      return value.runId === null && value.relatedRecordId === null
        && sameKeys(value.details, ["referenceId", "kind", "subject", "text", "revision", "status"])
        && validReferenceVersion({ ...value.details, updatedBy: value.actorId, updatedAt: value.recordedAt });
    }
    if (value.kind === "label-check" || value.kind === "date-code-check") {
      if (value.runId === null || value.relatedRecordId !== null || !sameKeys(value.details,
        ["subject", "observedText", "referenceId", "expectedReferenceRevision", "notes", "comparison",
          "reference", "outcome", "notEvaluatedReason"])
        || value.details.comparison !== "literal-nfc-trim"
        || (value.details.reference !== null && !validReferenceVersion(value.details.reference))) return false;
      const normalized = normalizeLiteralCheck({
        subject: value.details.subject,
        observedText: value.details.observedText,
        referenceId: value.details.referenceId,
        expectedReferenceRevision: value.details.expectedReferenceRevision,
        notes: value.details.notes,
      });
      if (!normalizedDetailsMatch(value.details, normalized)) return false;
      const expected = evaluateQcLiteral({
        kind: value.kind,
        subject: value.details.subject,
        observedText: value.details.observedText,
        reference: value.details.reference,
        expectedReferenceRevision: value.details.expectedReferenceRevision,
        unavailableReason: value.details.notEvaluatedReason,
      });
      return value.details.outcome === expected.outcome
        && value.details.notEvaluatedReason === expected.notEvaluatedReason;
    }
    if (value.kind === "component-check") {
      return value.runId !== null && value.relatedRecordId === null
        && sameKeys(value.details, ["componentKey", "presence", "notes", "component", "componentSnapshot"])
        && normalizedDetailsMatch(value.details, normalizeComponentCheck({
          componentKey: value.details.componentKey,
          presence: value.details.presence,
          notes: value.details.notes,
        }))
        && validComponent(value.details.component) && validComponentSnapshot(value.details.componentSnapshot)
        && value.details.component.componentKey === value.details.componentKey;
    }
    if (value.kind === "allergen-review") {
      return value.runId !== null && value.relatedRecordId === null
        && sameKeys(value.details, ["componentKey", "stagingStatus", "notes", "component", "componentSnapshot", "allergenMapping"])
        && normalizedDetailsMatch(value.details, normalizeAllergenReview({
          componentKey: value.details.componentKey,
          stagingStatus: value.details.stagingStatus,
          notes: value.details.notes,
        }))
        && validComponent(value.details.component) && value.details.component.componentType === "ingredient"
        && validComponentSnapshot(value.details.componentSnapshot) && validAllergenMapping(value.details.allergenMapping)
        && value.details.component.componentKey === value.details.componentKey
        && value.details.allergenMapping.componentKey === value.details.componentKey;
    }
    if (value.kind === "cleaning") {
      return value.runId !== null && value.relatedRecordId === null && sameKeys(value.details, ["area", "status", "notes"])
        && normalizedDetailsMatch(value.details, normalizeCleaning(value.details));
    }
    if (value.kind === "cleaning-verification") {
      return value.runId !== null && value.relatedRecordId !== null && sameKeys(value.details, ["status", "notes"])
        && normalizedDetailsMatch(value.details, normalizeVerification(value.details));
    }
    if (value.kind === "sign-off") {
      return value.runId !== null && value.relatedRecordId === null && sameKeys(value.details, ["highWaterMark"])
        && HIGH_WATER_MARK.test(value.details.highWaterMark)
        && BigInt(value.details.highWaterMark) <= 9007199254740991n;
    }
    const normalized = normalizeMeasurement(value.kind, {
      phase: value.details.phase,
      value: value.details.value,
      unit: value.details.unit,
      targetKey: value.details.targetKey,
      notes: value.details.notes,
    });
    if (value.relatedRecordId !== null || !normalizedDetailsMatch(value.details, normalized)) return false;
    if (!QC_OUTCOMES_SAFE.has(value.details.outcome)
      || (value.details.target !== null && !validTarget(value.details.target))
      || value.details.targetKey !== (value.details.target?.targetKey ?? value.details.targetKey)) return false;
    const expected = evaluateQcMeasurement({
      kind: value.kind,
      value: value.details.value,
      unit: value.details.unit,
      targetKey: value.details.targetKey,
      target: value.details.target,
    });
    return value.details.outcome === expected.outcome
      && value.details.notEvaluatedReason === expected.notEvaluatedReason;
  } catch {
    return false;
  }
}

const QC_OUTCOMES_SAFE = new Set(["pass", "fail", "not-evaluated"]);

function requireResult(result, predicate) {
  const value = result?.rows?.[0]?.result;
  if (!predicate(value)) {
    throw new QcServiceError("INVALID_STORAGE_RESPONSE", "QC storage returned an invalid response.", 502);
  }
  return value;
}

function validDashboard(value, runId) {
  if (!sameKeys(value, ["run", "highWaterMark", "records", "components", "componentSnapshot",
    "allergenMappings", "signOff", "newEvidenceSinceSignOff"])
    || value.run?.id !== runId || !HIGH_WATER_MARK.test(value.highWaterMark)
    || !Array.isArray(value.records) || !value.records.every(validRecord)
    || !value.records.every((record) => record.runId === runId)
    || !value.records.every((record, index) => index === 0
      || BigInt(record.sequence) > BigInt(value.records[index - 1].sequence))
    || value.highWaterMark !== (value.records.at(-1)?.sequence ?? "0")
    || !Array.isArray(value.components) || !value.components.every(validComponent)
    || !validComponentSnapshot(value.componentSnapshot)
    || !Array.isArray(value.allergenMappings) || value.allergenMappings.length !== value.components.length
    || !value.allergenMappings.every((mapping, index) => validAllergenMapping(mapping)
      && mapping.componentKey === value.components[index].componentKey)
    || !validSignOff(value.signOff) || typeof value.newEvidenceSinceSignOff !== "boolean") return false;
  if (value.signOff === null) return value.newEvidenceSinceSignOff === false;
  const signedRecord = value.records.find((record) => record.recordId === value.signOff.recordId);
  return signedRecord?.kind === "sign-off" && signedRecord.actorId === value.signOff.actorId
    && signedRecord.details.highWaterMark === value.signOff.highWaterMark
    && signedRecord.recordedAt === value.signOff.signedAt
    && value.newEvidenceSinceSignOff === hasNewQcEvidenceSinceSignOff(value.records, value.signOff);
}

function validTargets(value) {
  return value && typeof value === "object" && !Array.isArray(value)
    && Array.isArray(value.targets) && value.targets.every(validTarget);
}

function validEmbeddedDashboard(value, runId) {
  return validDashboard({
    run: value?.run,
    highWaterMark: value?.highWaterMark,
    records: value?.records,
    components: value?.components,
    componentSnapshot: value?.componentSnapshot,
    allergenMappings: value?.allergenMappings,
    signOff: value?.signOff,
    newEvidenceSinceSignOff: value?.newEvidenceSinceSignOff,
  }, runId);
}

function validMutation(value, runId, expectedKind = null) {
  return value && value.outcome === "accepted" && typeof value.replayed === "boolean"
    && validRecord(value.record) && (expectedKind === null || value.record.kind === expectedKind)
    && value.record.runId === runId && validEmbeddedDashboard(value, runId)
    && value.records.some((record) => JSON.stringify(record) === JSON.stringify(value.record));
}

function validPlanningReview(value) {
  return sameKeys(value, ["revision", "state", "notes", "actorId", "reviewedAt"])
    && Number.isSafeInteger(value.revision) && value.revision >= 1
    && ["pending", "reviewed", "needs-attention"].includes(value.state)
    && typeof value.notes === "string" && value.notes.length <= 1000 && !CONTROL.test(value.notes)
    && UUID.test(value.actorId) && TIMESTAMP.test(value.reviewedAt);
}

function validPlanningItem(value) {
  if (!sameKeys(value, ["itemId", "position", "active", "sourceKind", "scheduleRunId", "recipeCode",
    "importId", "sourceLabel", "sourceCount", "notes", "currentReview", "reviews"])
    || !UUID.test(value.itemId) || !Number.isSafeInteger(value.position)
    || value.position < 0 || typeof value.active !== "boolean"
    || !["applied-recipe", "committed-import"].includes(value.sourceKind)
    || typeof value.sourceLabel !== "string" || value.sourceLabel.length < 1
    || value.sourceLabel.length > 500 || CONTROL.test(value.sourceLabel)
    || typeof value.notes !== "string" || value.notes.length > 1000 || CONTROL.test(value.notes)
    || !Array.isArray(value.reviews) || !value.reviews.every(validPlanningReview)
    || !value.reviews.every((review, index) => index === 0
      || value.reviews[index - 1].revision > review.revision)
    || !(value.currentReview === null || validPlanningReview(value.currentReview))) return false;
  if (JSON.stringify(value.currentReview) !== JSON.stringify(value.reviews[0] ?? null)) return false;
  if (value.sourceKind === "applied-recipe") {
    return UUID.test(value.scheduleRunId) && typeof value.recipeCode === "string" && CODE.test(value.recipeCode)
      && value.importId === null && value.sourceCount === null;
  }
  return value.scheduleRunId === null && value.recipeCode === null && UUID.test(value.importId)
    && Number.isSafeInteger(value.sourceCount) && value.sourceCount >= 0 && value.sourceCount <= 2000;
}

function validPlanningList(value, listId = null) {
  return sameKeys(value, ["listId", "productionDate", "kind", "revision", "notes", "createdBy", "createdAt",
    "updatedBy", "updatedAt", "items"])
    && UUID.test(value.listId) && (listId === null || value.listId === listId)
    && isPlanningDate(value.productionDate) && ["label", "date-code"].includes(value.kind)
    && Number.isSafeInteger(value.revision) && value.revision >= 1
    && typeof value.notes === "string" && value.notes.length <= 1000 && !CONTROL.test(value.notes)
    && UUID.test(value.createdBy) && TIMESTAMP.test(value.createdAt)
    && UUID.test(value.updatedBy) && TIMESTAMP.test(value.updatedAt)
    && Array.isArray(value.items) && value.items.every(validPlanningItem)
    && new Set(value.items.map((item) => item.itemId)).size === value.items.length
    && value.items.filter((item) => item.active).every((item, index, active) => item.position === index
      && active.every((other) => other === item || other.itemId !== item.itemId));
}

function validPlanning(value, productionDate) {
  if (!sameKeys(value, ["productionDate", "schedule", "committedImports", "lists"])
    || value.productionDate !== productionDate || !sameKeys(value.schedule, ["revision", "runs"])
    || !Number.isSafeInteger(value.schedule.revision) || value.schedule.revision < 0
    || !Array.isArray(value.schedule.runs) || value.schedule.runs.length > 100
    || !Array.isArray(value.committedImports) || !Array.isArray(value.lists)) return false;
  if (!value.schedule.runs.every((run) => sameKeys(run,
    ["runId", "productCode", "productionSetupCode", "targetCases", "recipes"])
    && UUID.test(run.runId) && CODE.test(run.productCode) && CODE.test(run.productionSetupCode)
    && Number.isSafeInteger(run.targetCases) && run.targetCases >= 1 && run.targetCases <= 1_000_000
    && Array.isArray(run.recipes) && run.recipes.length <= 20
    && run.recipes.every((recipe) => sameKeys(recipe, ["code", "name"])
      && typeof recipe.code === "string" && CODE.test(recipe.code)
      && typeof recipe.name === "string" && recipe.name.length >= 1 && recipe.name.length <= 200))) return false;
  if (!value.committedImports.every((item) => sameKeys(item,
    ["importId", "fileName", "rowCount", "status", "createdAt"])
    && UUID.test(item.importId) && typeof item.fileName === "string" && item.fileName.length <= 500
    && Number.isSafeInteger(item.rowCount) && item.rowCount >= 0 && item.rowCount <= 2000
    && ["staged", "applied", "undone"].includes(item.status) && TIMESTAMP.test(item.createdAt))) return false;
  return value.lists.every((list) => validPlanningList(list) && list.productionDate === productionDate);
}

function validPlanningReviewItems(value, productionDate) {
  return sameKeys(value, ["productionDate", "items"]) && value.productionDate === productionDate
    && Array.isArray(value.items) && value.items.every((item) => {
      if (!sameKeys(item, ["itemId", "position", "active", "sourceKind", "scheduleRunId", "recipeCode",
        "importId", "sourceLabel", "sourceCount", "notes", "currentReview", "reviews",
        "listId", "productionDate", "kind", "listRevision"])) return false;
      const { listId, productionDate: itemDate, kind, listRevision, ...planningItem } = item;
      return UUID.test(listId) && itemDate === productionDate && ["label", "date-code"].includes(kind)
        && Number.isSafeInteger(listRevision) && listRevision >= 1 && validPlanningItem(planningItem);
    });
}

function validPlanningMutation(value, listId) {
  return sameKeys(value, ["outcome", "replayed", "list"])
    && ["accepted", "conflict"].includes(value.outcome) && typeof value.replayed === "boolean"
    && (value.list === null || validPlanningList(value.list, listId))
    && (value.outcome !== "accepted" || value.list !== null);
}

export function createQcService({ query }) {
  if (typeof query !== "function") throw new TypeError("A parameterized database query function is required.");

  async function execute(sql, values, predicate) {
    try {
      return requireResult(await query(sql, values), predicate);
    } catch (error) {
      if (error instanceof QcServiceError) throw error;
      throw storageError(error);
    }
  }

  return Object.freeze({
    async getDashboard({ auth, runId }) {
      identity(auth, "record-qc");
      const normalizedRunId = uuid(runId, "runId");
      return execute(SQL.dashboard, [auth.actorId, normalizedRunId], (value) => validDashboard(value, normalizedRunId));
    },

    async getTargets({ auth }) {
      identity(auth, "record-qc");
      return execute(SQL.targets, [auth.actorId.toLowerCase()], validTargets);
    },

    async listReferences({ auth, filters, cursor }) {
      identity(auth, "record-qc");
      const normalizedFilters = normalizeReferenceFilters(filters);
      const normalizedCursor = referenceCursor(cursor);
      return execute(SQL.references, [auth.actorId.toLowerCase(), JSON.stringify(normalizedFilters), normalizedCursor], validReferences);
    },

    async publishReference({ auth, requestId, referenceId, expectedRevision, details }) {
      const actor = identity(auth, "manage-qc");
      const normalizedRequestId = uuid(requestId, "requestId");
      const normalizedReferenceId = uuid(referenceId, "referenceId");
      if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0) throw invalid("Reference revision is invalid.");
      const normalizedDetails = normalizeReference(details);
      const requestHash = hashRequest({
        facilityId: actor.facilityId, actorId: actor.actorId, requestId: normalizedRequestId,
        referenceId: normalizedReferenceId, expectedRevision, details: normalizedDetails,
      });
      return execute(SQL.reference, [actor.actorId, normalizedRequestId, requestHash, normalizedReferenceId,
        expectedRevision, JSON.stringify(normalizedDetails)], (value) => validReferenceMutation(value, normalizedReferenceId));
    },

    async setReferenceStatus({ auth, requestId, referenceId, expectedRevision, status }) {
      const actor = identity(auth, "manage-qc");
      const normalizedRequestId = uuid(requestId, "requestId");
      const normalizedReferenceId = uuid(referenceId, "referenceId");
      if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 1) throw invalid("Reference revision is invalid.");
      if (!["active", "withdrawn"].includes(status)) throw invalid("Reference status must be active or withdrawn.");
      const requestHash = hashRequest({
        facilityId: actor.facilityId, actorId: actor.actorId, requestId: normalizedRequestId,
        referenceId: normalizedReferenceId, expectedRevision, status,
      });
      return execute(SQL.referenceStatus, [actor.actorId, normalizedRequestId, requestHash, normalizedReferenceId,
        expectedRevision, status], (value) => validReferenceMutation(value, normalizedReferenceId)
          && (value.outcome !== "accepted" || value.reference.status === status));
    },

    async record({ auth, kind, requestId, runId, details }) {
      const actor = identity(auth, "record-qc");
      if (!["lot", "weight-check", "brix-check", "component-check", "allergen-review", "cleaning",
        "label-check", "date-code-check"].includes(kind)) {
        throw invalid("Unsupported QC record kind.");
      }
      const normalizedRequestId = uuid(requestId, "requestId");
      const normalizedRunId = uuid(runId, "runId");
      const normalizers = {
        lot: normalizeLot,
        "component-check": normalizeComponentCheck,
        "allergen-review": normalizeAllergenReview,
        cleaning: normalizeCleaning,
      };
      const normalizedDetails = kind === "weight-check" || kind === "brix-check"
        ? normalizeMeasurement(kind, details)
        : kind === "label-check" || kind === "date-code-check"
          ? normalizeLiteralCheck(details) : normalizers[kind](details);
      const requestHash = hashRequest({
        facilityId: actor.facilityId, actorId: actor.actorId, requestId: normalizedRequestId,
        kind, runId: normalizedRunId, details: normalizedDetails,
      });
      return execute(SQL[kind], [actor.actorId, normalizedRequestId, requestHash, normalizedRunId,
        JSON.stringify(normalizedDetails)], (value) => validMutation(value, normalizedRunId, kind));
    },

    async verifyCleaning({ auth, requestId, cleaningRecordId, details }) {
      const actor = identity(auth, "manage-qc");
      const normalizedRequestId = uuid(requestId, "requestId");
      const normalizedRecordId = uuid(cleaningRecordId, "cleaningRecordId");
      const normalizedDetails = normalizeVerification(details);
      const requestHash = hashRequest({
        facilityId: actor.facilityId, actorId: actor.actorId, requestId: normalizedRequestId,
        kind: "cleaning-verification", cleaningRecordId: normalizedRecordId, details: normalizedDetails,
      });
      return execute(SQL.verification, [actor.actorId, normalizedRequestId, requestHash,
        normalizedRecordId, JSON.stringify(normalizedDetails)], (value) => {
        const resultRunId = value?.run?.id;
        return typeof resultRunId === "string" && UUID.test(resultRunId)
          && validMutation(value, resultRunId, "cleaning-verification")
          && value.record.relatedRecordId === normalizedRecordId;
      });
    },

    async signOff({ auth, requestId, runId, expectedHighWaterMark }) {
      const actor = identity(auth, "manage-qc");
      const normalizedRequestId = uuid(requestId, "requestId");
      const normalizedRunId = uuid(runId, "runId");
      const normalizedHighWaterMark = highWaterMark(expectedHighWaterMark);
      const requestHash = hashRequest({
        facilityId: actor.facilityId, actorId: actor.actorId, requestId: normalizedRequestId,
        kind: "sign-off", runId: normalizedRunId, expectedHighWaterMark: normalizedHighWaterMark,
      });
      return execute(SQL.signOff, [actor.actorId, normalizedRequestId, requestHash,
        normalizedRunId, normalizedHighWaterMark], (value) => value
          && typeof value.replayed === "boolean"
          && ((value.outcome === "accepted" && validMutation(value, normalizedRunId, "sign-off")
              && value.signOff?.recordId === value.record.recordId)
            || (value.outcome === "conflict" && value.replayed === false
              && value.expectedHighWaterMark === normalizedHighWaterMark
              && validEmbeddedDashboard(value, normalizedRunId))));
    },

    async getPlanning({ auth, productionDate }) {
      identity(auth, "record-qc");
      const normalizedDate = planningDate(productionDate);
      return execute(SQL.planning, [auth.actorId.toLowerCase(), normalizedDate],
        (value) => validPlanning(value, normalizedDate));
    },

    async listPlanningReview({ auth, filters }) {
      identity(auth, "record-qc");
      const normalized = normalizePlanningFilters(filters);
      return execute(SQL.planningReview, [auth.actorId.toLowerCase(), normalized.productionDate,
        normalized.kind, normalized.state, normalized.query],
      (value) => validPlanningReviewItems(value, normalized.productionDate));
    },

    async savePlanningList({ auth, requestId, listId, expectedRevision, details }) {
      const actor = identity(auth, "manage-qc");
      const normalizedRequestId = uuid(requestId, "requestId");
      const normalizedListId = uuid(listId, "listId");
      if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0) {
        throw invalid("Planning-list revision is invalid.");
      }
      const normalizedDetails = normalizePlanningList(details);
      const requestHash = hashRequest({
        facilityId: actor.facilityId, actorId: actor.actorId, requestId: normalizedRequestId,
        listId: normalizedListId, expectedRevision, details: normalizedDetails,
      });
      return execute(SQL.planningList, [actor.actorId, normalizedRequestId, requestHash, normalizedListId,
        expectedRevision, JSON.stringify(normalizedDetails)],
      (value) => validPlanningMutation(value, normalizedListId));
    },

    async reviewPlanningItem({ auth, requestId, listId, itemId, expectedRevision, details }) {
      const actor = identity(auth, "manage-qc");
      const normalizedRequestId = uuid(requestId, "requestId");
      const normalizedListId = uuid(listId, "listId");
      const normalizedItemId = uuid(itemId, "itemId");
      if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 1) {
        throw invalid("Planning-list revision is invalid.");
      }
      const normalizedDetails = normalizePlanningReview(details);
      const requestHash = hashRequest({
        facilityId: actor.facilityId, actorId: actor.actorId, requestId: normalizedRequestId,
        listId: normalizedListId, itemId: normalizedItemId, expectedRevision, details: normalizedDetails,
      });
      return execute(SQL.planningItemReview, [actor.actorId, normalizedRequestId, requestHash,
        normalizedListId, normalizedItemId, expectedRevision, JSON.stringify(normalizedDetails)],
      (value) => validPlanningMutation(value, normalizedListId));
    },

    async saveTarget({ auth, requestId, targetKey: key, expectedRevision, details }) {
      const actor = identity(auth, "manage-qc");
      const normalizedRequestId = uuid(requestId, "requestId");
      if (typeof key !== "string" || !TARGET_KEY.test(key)) throw invalid("Enter a valid target key.");
      if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0) throw invalid("Target revision is invalid.");
      const normalizedDetails = normalizeTarget(details);
      const requestHash = hashRequest({
        facilityId: actor.facilityId, actorId: actor.actorId, requestId: normalizedRequestId,
        targetKey: key, expectedRevision, details: normalizedDetails,
      });
      return execute(SQL.target, [actor.actorId, normalizedRequestId, requestHash, key,
        expectedRevision, JSON.stringify(normalizedDetails)], (value) => value
          && typeof value.replayed === "boolean"
          && ((value.outcome === "accepted" && validTarget(value.target) && validTargets(value))
            || (value.outcome === "conflict" && validTargets(value))));
    },
  });
}
