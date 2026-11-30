import test from "node:test";
import assert from "node:assert/strict";
import { evaluateQcLiteral, evaluateQcMeasurement, hasNewQcEvidenceSinceSignOff, normalizeQcLiteral } from "./qc-domain.mjs";
import { createQcService, QcServiceError } from "./qc-service.mjs";

const actorId = "81000000-0000-4000-8000-000000000001";
const facilityId = "81000000-0000-4000-8000-000000000002";
const runId = "81000000-0000-4000-8000-000000000003";
const requestId = "81000000-0000-4000-8000-000000000004";
const auth = { verified: true, actorId, facilityId, capabilities: ["record-qc", "manage-qc"] };
const updatedAt = "2026-11-25T00:00:00.000Z";
const component = {
  componentKey: "recipe:0:ingredient:0", componentType: "ingredient",
  recipeCode: "DOUGH", recipeName: "Dough", stationKey: "dough",
  productId: null, productCode: "FLOUR-01", productName: "Flour", quantity: "1", unit: "kg",
};
const componentSnapshot = {
  productionDate: "2026-11-25", source: "effective-plan", overlayRevision: 0,
  planCode: "PLAN-1", planName: "Plan 1",
};
const allergenMapping = {
  componentKey: component.componentKey, productCode: component.productCode,
  status: "reviewed", allergens: ["wheat"],
};

function target(overrides = {}) {
  return {
    targetKey: "DOUGH-BALL", kind: "weight", unit: "g", minimum: "450", maximum: "550",
    active: true, revision: 1, updatedBy: actorId, updatedAt, ...overrides,
  };
}

function record(kind = "weight-check", details = {}, overrides = {}) {
  const bases = {
    "weight-check": {
      phase: "pre-run", value: "500", unit: "g", targetKey: "DOUGH-BALL", notes: "",
      target: target(), outcome: "pass", notEvaluatedReason: null,
    },
    lot: { productCode: "FLOUR-01", lotNumber: "LOT-A", notes: "" },
    "component-check": {
      componentKey: component.componentKey, presence: "present", notes: "", component, componentSnapshot,
    },
    "allergen-review": {
      componentKey: component.componentKey, stagingStatus: "staged", notes: "",
      component, componentSnapshot, allergenMapping,
    },
    cleaning: { area: "Mixer 1", status: "cleaned", notes: "" },
    "cleaning-verification": { status: "verified", notes: "" },
    "sign-off": { highWaterMark: "1" },
  };
  return {
    recordId: "81000000-0000-4000-8000-000000000005", sequence: "1", runId,
    kind, actorId, relatedRecordId: kind === "cleaning-verification"
      ? "81000000-0000-4000-8000-000000000006" : null,
    details: { ...bases[kind], ...details }, recordedAt: updatedAt, ...overrides,
  };
}

function dashboard(records = [record()], overrides = {}) {
  return {
    run: { id: runId }, highWaterMark: records.at(-1)?.sequence ?? "0", records,
    components: [component], componentSnapshot, allergenMappings: [allergenMapping],
    signOff: null, newEvidenceSinceSignOff: false, ...overrides,
  };
}

function signedDashboard({ replayed = false } = {}) {
  const cleaning = record("cleaning");
  const signOff = record("sign-off", { highWaterMark: "1" }, {
    recordId: "81000000-0000-4000-8000-000000000007", sequence: "2",
  });
  return {
    outcome: "accepted", replayed, record: signOff,
    ...dashboard([cleaning, signOff], {
      signOff: {
        recordId: signOff.recordId, actorId, highWaterMark: "1", signedAt: updatedAt,
      },
    }),
  };
}

function serviceWith(result) {
  const calls = [];
  return {
    calls,
    service: createQcService({ query: async (text, values) => {
      calls.push({ text, values });
      return { rows: [{ result: typeof result === "function" ? result(values) : result }] };
    } }),
  };
}

test("QC target evaluation pins pass, fail, and every not-evaluated reason", () => {
  const input = { kind: "weight-check", value: "500", unit: "g", targetKey: "DOUGH-BALL", target: target() };
  assert.deepEqual(evaluateQcMeasurement(input), { outcome: "pass", notEvaluatedReason: null });
  assert.equal(evaluateQcMeasurement({ ...input, value: "551" }).outcome, "fail");
  assert.equal(evaluateQcMeasurement({ ...input, value: "449" }).outcome, "fail");
  assert.equal(evaluateQcMeasurement({ ...input, targetKey: null, target: null }).notEvaluatedReason, "no-reviewed-target");
  assert.equal(evaluateQcMeasurement({ ...input, target: null }).notEvaluatedReason, "target-unavailable");
  assert.equal(evaluateQcMeasurement({ ...input, target: target({ active: false }) }).notEvaluatedReason, "target-inactive");
  assert.equal(evaluateQcMeasurement({ ...input, target: target({ unit: "kg" }) }).notEvaluatedReason, "unit-mismatch");
  assert.equal(evaluateQcMeasurement({ ...input, target: target({ kind: "brix" }) }).notEvaluatedReason, "target-kind-mismatch");
});

test("QC service records normalized lots with a server hash and parameterized identity", async () => {
  const lot = record("lot", { lotNumber: "LOT-A", notes: "Intact" });
  lot.details = { notes: "Intact", lotNumber: "LOT-A", productCode: "FLOUR-01" };
  const { service, calls } = serviceWith({ outcome: "accepted", replayed: false, record: lot, ...dashboard([lot]) });
  const result = await service.record({ auth, kind: "lot", requestId, runId, details: {
    productCode: "FLOUR-01", lotNumber: "  LOT-A  ", notes: "  Intact  ",
  } });
  assert.equal(result.outcome, "accepted");
  assert.equal(calls.length, 1);
  assert.match(calls[0].text, /record_qc_lot/);
  assert.deepEqual(calls[0].values.slice(0, 2), [actorId, requestId]);
  assert.match(calls[0].values[2], /^[0-9a-f]{64}$/);
  assert.deepEqual(JSON.parse(calls[0].values[4]), lot.details);
});

test("QC measurement responses are recomputed rather than trusting a stored outcome", async () => {
  const { service } = serviceWith({ outcome: "accepted", replayed: false, record: record(), ...dashboard() });
  await service.record({ auth, kind: "weight-check", requestId, runId, details: {
    phase: "pre-run", value: "500", unit: "g", targetKey: "DOUGH-BALL", notes: "",
  } });
  const wrong = serviceWith({ outcome: "accepted", replayed: false,
    record: record("weight-check", { outcome: "fail" }), ...dashboard([record("weight-check", { outcome: "fail" })]) });
  await assert.rejects(() => wrong.service.record({ auth, kind: "weight-check", requestId, runId, details: {
    phase: "pre-run", value: "500", unit: "g", targetKey: "DOUGH-BALL", notes: "",
  } }), (error) => error instanceof QcServiceError && error.status === 502);
});

test("QC targets require manager capability and revision-fenced normalized bounds", async () => {
  const accepted = { outcome: "accepted", replayed: false, target: target(), targets: [target()] };
  const { service, calls } = serviceWith(accepted);
  const result = await service.saveTarget({ auth, requestId, targetKey: "DOUGH-BALL", expectedRevision: 0, details: {
    kind: "weight", unit: "g", minimum: "450", maximum: "550", active: true,
  } });
  assert.equal(result.target.revision, 1);
  assert.match(calls[0].text, /save_qc_target/);
  await assert.rejects(() => service.saveTarget({ auth: { ...auth, capabilities: ["record-qc"] },
    requestId, targetKey: "DOUGH-BALL", expectedRevision: 0, details: accepted.target }), /QC manager/);
  await assert.rejects(() => service.saveTarget({ auth, requestId, targetKey: "DOUGH-BALL", expectedRevision: 0,
    details: { kind: "weight", unit: "g", minimum: null, maximum: null, active: true } }), /at least one/);
});

test("QC sign-off staleness ignores the sign-off itself and detects only later evidence", () => {
  const cleaning = record("cleaning", {}, { sequence: "2" });
  const laterSignOff = record("sign-off", { highWaterMark: "2" }, { sequence: "3" });
  const signOff = { highWaterMark: "1" };
  assert.equal(hasNewQcEvidenceSinceSignOff([], null), false);
  assert.equal(hasNewQcEvidenceSinceSignOff([record()], signOff), false);
  assert.equal(hasNewQcEvidenceSinceSignOff([cleaning, laterSignOff], signOff), true);
  assert.equal(hasNewQcEvidenceSinceSignOff([laterSignOff], { highWaterMark: "2" }), false);
  assert.throws(() => hasNewQcEvidenceSinceSignOff("none", signOff), /records must be an array/);
  assert.throws(() => hasNewQcEvidenceSinceSignOff([], { highWaterMark: "01" }), /high-water mark/);
});

test("QC run verification records normalize commands and preserve server-owned evidence", async (t) => {
  const cases = [
    ["component-check", {
      componentKey: component.componentKey, presence: "unknown", notes: "  Not checked  ",
    }, { presence: "unknown", notes: "Not checked" }],
    ["allergen-review", {
      componentKey: component.componentKey, stagingStatus: "unknown", notes: "  Review later  ",
    }, { stagingStatus: "unknown", notes: "Review later" }],
    ["cleaning", { area: "  Mixer 1  ", status: "unknown", notes: "  Not checked  " },
      { area: "Mixer 1", status: "unknown", notes: "Not checked" }],
  ];
  for (const [kind, details, expected] of cases) {
    await t.test(kind, async () => {
      const stored = record(kind, expected);
      const { service, calls } = serviceWith({ outcome: "accepted", replayed: false, record: stored, ...dashboard([stored]) });
      const result = await service.record({ auth, kind, requestId, runId, details });
      assert.equal(result.record.kind, kind);
      assert.match(calls[0].text, new RegExp(kind === "component-check" ? "record_qc_component_check"
        : kind === "allergen-review" ? "record_qc_allergen_review" : "record_qc_cleaning"));
      assert.match(calls[0].values[2], /^[0-9a-f]{64}$/);
      for (const [key, value] of Object.entries(expected)) {
        assert.deepEqual(JSON.parse(calls[0].values[4])[key], value);
      }
      assert.equal("component" in JSON.parse(calls[0].values[4]), false);
      assert.equal("componentSnapshot" in JSON.parse(calls[0].values[4]), false);
      assert.equal("allergenMapping" in JSON.parse(calls[0].values[4]), false);
    });
  }
});

test("QC run verification rejects unsupported states before database work", async () => {
  const { service, calls } = serviceWith(dashboard());
  await assert.rejects(() => service.record({ auth, kind: "component-check", requestId, runId,
    details: { componentKey: "recipe:0:ingredient:0", presence: "yes", notes: "" } }), /present, absent, or unknown/);
  await assert.rejects(() => service.record({ auth, kind: "allergen-review", requestId, runId,
    details: { componentKey: "packaging:0", stagingStatus: "staged", notes: "" } }), /effective ingredient/);
  await assert.rejects(() => service.record({ auth, kind: "cleaning", requestId, runId,
    details: { area: "Mixer", status: "done", notes: "" } }), /cleaned, not cleaned, or unknown/);
  assert.equal(calls.length, 0);
});

test("QC cleaning verification hashes the target and requires an independent manager command", async () => {
  const cleaning = record("cleaning", {}, { recordId: "81000000-0000-4000-8000-000000000006" });
  const verification = record("cleaning-verification", { notes: "Confirmed" }, { sequence: "2" });
  const { service, calls } = serviceWith({
    outcome: "accepted", replayed: false, record: verification, ...dashboard([cleaning, verification]),
  });
  const result = await service.verifyCleaning({ auth, requestId, cleaningRecordId: cleaning.recordId,
    details: { status: "verified", notes: "  Confirmed  " } });
  assert.equal(result.record.relatedRecordId, cleaning.recordId);
  assert.match(calls[0].text, /verify_qc_cleaning/);
  assert.deepEqual(calls[0].values.slice(0, 2), [actorId, requestId]);
  assert.equal(calls[0].values[3], cleaning.recordId);
  assert.deepEqual(JSON.parse(calls[0].values[4]), { status: "verified", notes: "Confirmed" });
  await assert.rejects(() => service.verifyCleaning({ auth: { ...auth, capabilities: ["record-qc"] },
    requestId, cleaningRecordId: cleaning.recordId, details: { status: "verified", notes: "" } }), /QC manager/);
});

test("QC sign-off validates accepted, replayed, and stale canonical responses", async () => {
  const accepted = serviceWith(signedDashboard());
  const result = await accepted.service.signOff({ auth, requestId, runId, expectedHighWaterMark: "1" });
  assert.equal(result.outcome, "accepted");
  assert.match(accepted.calls[0].text, /sign_off_qc_run/);
  assert.deepEqual(accepted.calls[0].values.slice(0, 2), [actorId, requestId]);
  assert.equal(accepted.calls[0].values[4], "1");

  const replayed = serviceWith(signedDashboard({ replayed: true }));
  assert.equal((await replayed.service.signOff({ auth, requestId, runId, expectedHighWaterMark: "1" })).replayed, true);

  const later = record("lot", {}, { sequence: "3" });
  const conflict = serviceWith({
    outcome: "conflict", replayed: false, expectedHighWaterMark: "1",
    ...dashboard([record("cleaning"), record("sign-off", { highWaterMark: "1" }, {
      recordId: "81000000-0000-4000-8000-000000000007", sequence: "2",
    }), later], {
      signOff: {
        recordId: "81000000-0000-4000-8000-000000000007", actorId,
        highWaterMark: "1", signedAt: updatedAt,
      },
      newEvidenceSinceSignOff: true,
    }),
  });
  assert.equal((await conflict.service.signOff({ auth, requestId, runId, expectedHighWaterMark: "1" })).outcome, "conflict");
  await assert.rejects(() => accepted.service.signOff({ auth, requestId, runId, expectedHighWaterMark: "01" }), /high-water mark/);
});

test("QC reads reject unauthenticated, unauthorized, malformed, and invalid storage responses", async () => {
  const { service, calls } = serviceWith(dashboard());
  await assert.rejects(() => service.getDashboard({ auth: null, runId }), /Sign in/);
  await assert.rejects(() => service.getDashboard({ auth: { ...auth, capabilities: [] }, runId }), /does not include/);
  await assert.rejects(() => service.getDashboard({ auth, runId: "not-a-run" }), /UUID/);
  assert.equal(calls.length, 0);
  const invalid = serviceWith({ run: { id: runId }, highWaterMark: "0", records: "none" });
  await assert.rejects(() => invalid.service.getDashboard({ auth, runId }), /invalid response/);
});

test("QC storage errors map to deliberate safe statuses without exposing SQL", async () => {
  for (const [code, status] of [["P0002", 404], ["42501", 403], ["P2002", 409], ["22023", 400]]) {
    const service = createQcService({ query: async () => { throw Object.assign(new Error("private SQL detail"), { code }); } });
    await assert.rejects(() => service.getTargets({ auth }), (error) => {
      assert.equal(error.status, status);
      assert.doesNotMatch(error.message, /private SQL/);
      return true;
    });
  }
});


const referenceId = "81000000-0000-4000-8000-000000000008";

function referenceVersion(overrides = {}) {
  return {
    referenceId, kind: "label", subject: "Outer shipper", text: "KEEP FROZEN",
    revision: 1, status: "active", updatedBy: actorId, updatedAt, ...overrides,
  };
}

function reference(overrides = {}) {
  const current = referenceVersion(overrides);
  return { ...current, createdBy: actorId, createdAt: updatedAt, versions: [current] };
}

function literalRecord(kind = "label-check", details = {}, overrides = {}) {
  const referenceSnapshot = referenceVersion();
  return record(kind, {
    subject: "Outer shipper", observedText: "KEEP FROZEN", referenceId,
    expectedReferenceRevision: 1, notes: "", comparison: "literal-nfc-trim",
    reference: referenceSnapshot, outcome: "pass", notEvaluatedReason: null, ...details,
  }, overrides);
}

function referenceMutation(overrides = {}) {
  const current = reference();
  return {
    outcome: "accepted", replayed: false, reference: current,
    references: [current], nextCursor: null, ...overrides,
  };
}

test("QC literal normalization is NFC plus boundary trim only", () => {
  assert.equal(normalizeQcLiteral("  Cafe\u0301  "), "Café");
  assert.equal(normalizeQcLiteral(" A  B "), "A  B");
  assert.equal(normalizeQcLiteral(" A-B "), "A-B");
  assert.throws(() => normalizeQcLiteral(null), /must be a string/);
});

test("QC literal evaluation preserves meaningful differences and every unavailable reason", () => {
  const input = {
    kind: "label-check", subject: "Outer shipper", observedText: "KEEP FROZEN",
    reference: referenceVersion(), expectedReferenceRevision: 1,
  };
  assert.deepEqual(evaluateQcLiteral(input), { outcome: "pass", notEvaluatedReason: null });
  assert.equal(evaluateQcLiteral({ ...input, observedText: "keep frozen" }).outcome, "fail");
  assert.equal(evaluateQcLiteral({ ...input, observedText: "KEEP-FROZEN" }).outcome, "fail");
  assert.equal(evaluateQcLiteral({ ...input, observedText: "KEEP  FROZEN" }).outcome, "fail");
  assert.equal(evaluateQcLiteral({ ...input, reference: null, unavailableReason: "missing" }).notEvaluatedReason, "missing");
  assert.equal(evaluateQcLiteral({ ...input, reference: null, unavailableReason: "ambiguous" }).notEvaluatedReason, "ambiguous");
  assert.equal(evaluateQcLiteral({ ...input, reference: null, unavailableReason: "withdrawn" }).notEvaluatedReason, "withdrawn");
  assert.equal(evaluateQcLiteral({ ...input, reference: referenceVersion({ kind: "date-code" }) }).notEvaluatedReason, "inapplicable");
  assert.equal(evaluateQcLiteral({ ...input, subject: "Different" }).notEvaluatedReason, "inapplicable");
  assert.equal(evaluateQcLiteral({ ...input, reference: referenceVersion({ status: "withdrawn" }) }).notEvaluatedReason, "withdrawn");
  assert.equal(evaluateQcLiteral({ ...input, expectedReferenceRevision: 2 }).notEvaluatedReason, "stale");
  assert.equal(evaluateQcLiteral({ ...input, kind: "date-code-check", observedText: "2032-06-02",
    reference: referenceVersion({ kind: "date-code", text: "02 JUN 2032" }) }).outcome, "fail");
  assert.throws(() => evaluateQcLiteral({ ...input, reference: null, unavailableReason: "pass" }), /Invalid unavailable/);
  assert.throws(() => evaluateQcLiteral({ ...input, kind: "weight-check" }), /Unsupported/);
});

test("QC reference reads normalize filters and cursors and reject invalid responses", async () => {
  const listed = { references: [reference()], nextCursor: "T3V0ZXIgc2hpcHBlcg.81000000-0000-4000-8000-000000000008" };
  const { service, calls } = serviceWith(listed);
  const result = await service.listReferences({ auth,
    filters: { kind: "label", status: "active", query: "  Outer  " }, cursor: listed.nextCursor });
  assert.equal(result.references.length, 1);
  assert.match(calls[0].text, /list_qc_references/);
  assert.deepEqual(calls[0].values, [actorId, JSON.stringify({ kind: "label", status: "active", query: "Outer" }), listed.nextCursor]);
  await service.listReferences({ auth });
  assert.deepEqual(calls[1].values, [actorId, JSON.stringify({ kind: null, status: null, query: null }), null]);
  for (const options of [
    { filters: { kind: "other" } }, { filters: { status: "deleted" } },
    { filters: { unsupported: true } }, { cursor: "bad cursor" },
  ]) await assert.rejects(() => service.listReferences({ auth, ...options }), QcServiceError);
  assert.equal(calls.length, 2);
  const invalid = serviceWith({ references: [reference({ text: " unnormalized " })], nextCursor: null });
  await assert.rejects(() => invalid.service.listReferences({ auth }), /invalid response/);
  await assert.rejects(() => service.listReferences({ auth: { ...auth, capabilities: [] } }), /does not include/);
});

test("QC reference publication normalizes canonical hashes and validates accepted/conflict responses", async () => {
  const { service, calls } = serviceWith(referenceMutation());
  const first = await service.publishReference({ auth, requestId, referenceId, expectedRevision: 0,
    details: { kind: "label", subject: "  Outer shipper  ", text: "  KEEP FROZEN  " } });
  assert.equal(first.reference.revision, 1);
  assert.match(calls[0].text, /publish_qc_reference/);
  assert.deepEqual(calls[0].values.slice(0, 2), [actorId, requestId]);
  assert.match(calls[0].values[2], /^[0-9a-f]{64}$/u);
  assert.deepEqual(JSON.parse(calls[0].values[5]), { kind: "label", subject: "Outer shipper", text: "KEEP FROZEN" });
  const reverseKeys = (value) => Array.isArray(value) ? value.map(reverseKeys)
    : value && typeof value === "object"
      ? Object.fromEntries(Object.entries(value).reverse().map(([key, nested]) => [key, reverseKeys(nested)])) : value;
  const jsonbOrdered = serviceWith(reverseKeys(referenceMutation()));
  assert.equal((await jsonbOrdered.service.publishReference({ auth, requestId, referenceId, expectedRevision: 0,
    details: { kind: "label", subject: "Outer shipper", text: "KEEP FROZEN" } })).outcome, "accepted",
  "JSONB object key order must not invalidate an otherwise canonical reference response");
  await service.publishReference({ auth, requestId, referenceId, expectedRevision: 0,
    details: { text: "KEEP FROZEN", subject: "Outer shipper", kind: "label" } });
  assert.equal(calls[1].values[2], calls[0].values[2]);

  const conflict = serviceWith({ outcome: "conflict", replayed: false, references: [reference()], nextCursor: null });
  assert.equal((await conflict.service.publishReference({ auth, requestId, referenceId, expectedRevision: 0,
    details: { kind: "label", subject: "Outer shipper", text: "KEEP FROZEN" } })).outcome, "conflict");
  await assert.rejects(() => service.publishReference({ auth: { ...auth, capabilities: ["record-qc"] },
    requestId, referenceId, expectedRevision: 0,
    details: { kind: "label", subject: "Outer shipper", text: "KEEP FROZEN" } }), /QC manager/);
  await assert.rejects(() => service.publishReference({ auth, requestId, referenceId, expectedRevision: -1,
    details: { kind: "label", subject: "Outer shipper", text: "KEEP FROZEN" } }), /revision/);
  const tampered = serviceWith(referenceMutation({ unexpected: true }));
  await assert.rejects(() => tampered.service.publishReference({ auth, requestId, referenceId, expectedRevision: 0,
    details: { kind: "label", subject: "Outer shipper", text: "KEEP FROZEN" } }), /invalid response/);
});

test("QC reference status commands are revision fenced and verify the requested status", async () => {
  const withdrawn = reference({ status: "withdrawn", revision: 2, versions: undefined });
  withdrawn.versions = [referenceVersion({ status: "withdrawn", revision: 2 }), referenceVersion()];
  const { service, calls } = serviceWith(referenceMutation({ reference: withdrawn, references: [withdrawn] }));
  const result = await service.setReferenceStatus({ auth, requestId, referenceId, expectedRevision: 1, status: "withdrawn" });
  assert.equal(result.reference.status, "withdrawn");
  assert.match(calls[0].text, /set_qc_reference_status/);
  assert.deepEqual(calls[0].values.slice(3), [referenceId, 1, "withdrawn"]);
  const wrong = serviceWith(referenceMutation());
  await assert.rejects(() => wrong.service.setReferenceStatus({ auth, requestId, referenceId,
    expectedRevision: 1, status: "withdrawn" }), /invalid response/);
  await assert.rejects(() => service.setReferenceStatus({ auth, requestId, referenceId,
    expectedRevision: 0, status: "active" }), /revision/);
  await assert.rejects(() => service.setReferenceStatus({ auth, requestId, referenceId,
    expectedRevision: 1, status: "deleted" }), /active or withdrawn/);
});

test("QC label and date-code records use literal normalizers and parameterized SQL", async (t) => {
  for (const kind of ["label-check", "date-code-check"]) {
    await t.test(kind, async () => {
      const stored = literalRecord(kind, kind === "date-code-check" ? {
        reference: referenceVersion({ kind: "date-code", text: "02 JUN 2032" }),
        observedText: "02 JUN 2032",
      } : {});
      const { service, calls } = serviceWith({ outcome: "accepted", replayed: false,
        record: stored, ...dashboard([stored]) });
      const result = await service.record({ auth, kind, requestId, runId, details: {
        subject: "  Outer shipper  ", observedText: kind === "date-code-check" ? " 02 JUN 2032 " : " KEEP FROZEN ",
        referenceId: referenceId.toUpperCase(), expectedReferenceRevision: 1, notes: "  Observed at pack-out  ",
      } });
      assert.equal(result.record.kind, kind);
      assert.match(calls[0].text, new RegExp(kind === "label-check" ? "record_qc_label_check" : "record_qc_date_code_check"));
      assert.deepEqual(JSON.parse(calls[0].values[4]), {
        subject: "Outer shipper", observedText: kind === "date-code-check" ? "02 JUN 2032" : "KEEP FROZEN",
        referenceId, expectedReferenceRevision: 1, notes: "Observed at pack-out",
      });
      assert.equal("reference" in JSON.parse(calls[0].values[4]), false);
      assert.equal("outcome" in JSON.parse(calls[0].values[4]), false);
    });
  }
});

test("QC literal storage responses are recomputed and malformed snapshots fail closed", async () => {
  const details = {
    subject: "Outer shipper", observedText: "KEEP FROZEN", referenceId,
    expectedReferenceRevision: 1, notes: "",
  };
  const wrongRecord = literalRecord("label-check", { outcome: "fail" });
  const wrong = serviceWith({ outcome: "accepted", replayed: false,
    record: wrongRecord, ...dashboard([wrongRecord]) });
  await assert.rejects(() => wrong.service.record({ auth, kind: "label-check", requestId, runId, details }), /invalid response/);
  const missingReference = literalRecord("label-check", {
    reference: null, referenceId: null, expectedReferenceRevision: null,
    outcome: "pass", notEvaluatedReason: null,
  });
  const malformed = serviceWith({ outcome: "accepted", replayed: false,
    record: missingReference, ...dashboard([missingReference]) });
  await assert.rejects(() => malformed.service.record({ auth, kind: "label-check", requestId, runId,
    details: { ...details, referenceId: null, expectedReferenceRevision: null } }), /invalid response/);
  await assert.rejects(() => wrong.service.record({ auth, kind: "label-check", requestId, runId,
    details: { ...details, extra: true } }), /unsupported fields/);
});


const planningListId = "81000000-0000-4000-8000-000000000040";
const planningItemId = "81000000-0000-4000-8000-000000000041";
const planningImportId = "81000000-0000-4000-8000-000000000042";
const planningDate = "2035-09-24";

function planningReview(overrides = {}) {
  return {
    revision: 1, state: "reviewed", notes: "Checked", actorId,
    reviewedAt: updatedAt, ...overrides,
  };
}

function planningItem(overrides = {}) {
  const currentReview = planningReview();
  return {
    itemId: planningItemId, position: 0, active: true, sourceKind: "applied-recipe",
    scheduleRunId: runId, recipeCode: "DOUGH", importId: null,
    sourceLabel: "PIZZA · SETUP · DOUGH — Dough", sourceCount: null, notes: "Film",
    currentReview, reviews: [currentReview], ...overrides,
  };
}

function planningList(overrides = {}) {
  return {
    listId: planningListId, productionDate: planningDate, kind: "label", revision: 2,
    notes: "Upcoming", createdBy: actorId, createdAt: updatedAt,
    updatedBy: actorId, updatedAt, items: [planningItem()], ...overrides,
  };
}

function planning(overrides = {}) {
  return {
    productionDate: planningDate,
    schedule: {
      revision: 7,
      runs: [{
        runId, productCode: "PIZZA", productionSetupCode: "SETUP", targetCases: 20,
        recipes: [{ code: "DOUGH", name: "Dough" }],
      }],
    },
    committedImports: [{
      importId: planningImportId, fileName: "schedule.xlsx", rowCount: 1,
      status: "staged", createdAt: updatedAt,
    }],
    lists: [planningList()], ...overrides,
  };
}

test("QC planning reads authorize record-qc and parameterize date and review filters", async () => {
  const read = serviceWith(planning());
  const result = await read.service.getPlanning({ auth, productionDate: planningDate });
  assert.equal(result.committedImports[0].rowCount, 1);
  assert.match(read.calls[0].text, /get_qc_planning/);
  assert.deepEqual(read.calls[0].values, [actorId, planningDate]);

  const reviewItem = {
    ...planningItem(), listId: planningListId, productionDate: planningDate,
    kind: "label", listRevision: 2,
  };
  const filtered = serviceWith({ productionDate: planningDate, items: [reviewItem] });
  await filtered.service.listPlanningReview({ auth, filters: {
    productionDate: planningDate, kind: "label", state: "needs-attention", query: "  shipper  ",
  } });
  assert.match(filtered.calls[0].text, /list_qc_planning_review/);
  assert.deepEqual(filtered.calls[0].values, [actorId, planningDate, "label", "needs-attention", "shipper"]);
  await assert.rejects(() => filtered.service.getPlanning({
    auth: { ...auth, capabilities: [] }, productionDate: planningDate,
  }), /QC recording/);
  await assert.rejects(() => filtered.service.getPlanning({ auth, productionDate: "2035-02-30" }), /valid QC planning production date/);
});

test("QC planning saves normalize source links and exact command hashes", async () => {
  const accepted = { outcome: "accepted", replayed: false, list: planningList() };
  const { service, calls } = serviceWith(accepted);
  const details = {
    productionDate: planningDate, kind: "label", notes: "  Upcoming  ",
    items: [{
      itemId: planningItemId, sourceKind: "applied-recipe", scheduleRunId: runId,
      recipeCode: "DOUGH", importId: null, notes: "  Film  ",
    }],
  };
  await service.savePlanningList({ auth, requestId, listId: planningListId, expectedRevision: 1, details });
  assert.match(calls[0].text, /save_qc_planning_list/);
  assert.deepEqual(calls[0].values.slice(0, 2), [actorId, requestId]);
  assert.match(calls[0].values[2], /^[0-9a-f]{64}$/);
  assert.deepEqual(JSON.parse(calls[0].values[5]), {
    productionDate: planningDate, kind: "label", notes: "Upcoming",
    items: [{ itemId: planningItemId, sourceKind: "applied-recipe", notes: "Film",
      scheduleRunId: runId, recipeCode: "DOUGH", importId: null }],
  });
  await assert.rejects(() => service.savePlanningList({
    auth: { ...auth, capabilities: ["record-qc"] }, requestId, listId: planningListId,
    expectedRevision: 1, details,
  }), /QC manager/);
  await assert.rejects(() => service.savePlanningList({ auth, requestId, listId: planningListId,
    expectedRevision: 1, details: { ...details, items: [details.items[0], details.items[0]] } }), /item IDs cannot repeat/);
});

test("QC planning reviews are revision-fenced and malformed import rows fail closed", async () => {
  const accepted = { outcome: "accepted", replayed: false, list: planningList() };
  const { service, calls } = serviceWith(accepted);
  await service.reviewPlanningItem({ auth, requestId, listId: planningListId, itemId: planningItemId,
    expectedRevision: 1, details: { state: "reviewed", notes: "  Checked  " } });
  assert.match(calls[0].text, /review_qc_planning_item/);
  assert.deepEqual(calls[0].values.slice(3, 6), [planningListId, planningItemId, 1]);
  assert.deepEqual(JSON.parse(calls[0].values[6]), { state: "reviewed", notes: "Checked" });

  const conflict = serviceWith({ outcome: "conflict", replayed: false, list: planningList({ revision: 3 }) });
  const result = await conflict.service.reviewPlanningItem({ auth, requestId, listId: planningListId,
    itemId: planningItemId, expectedRevision: 1, details: { state: "pending", notes: "" } });
  assert.equal(result.list.revision, 3);

  const rawImport = serviceWith(planning({
    committedImports: [{ ...planning().committedImports[0], runs: [{ brand: "not allowed" }] }],
  }));
  await assert.rejects(() => rawImport.service.getPlanning({ auth, productionDate: planningDate }),
    /invalid response/);
  const missingReview = serviceWith({ outcome: "accepted", replayed: false,
    list: planningList({ items: [planningItem({ currentReview: null })] }) });
  await assert.rejects(() => missingReview.service.savePlanningList({ auth, requestId,
    listId: planningListId, expectedRevision: 1, details: {
      productionDate: planningDate, kind: "label", notes: "", items: [],
    } }), /invalid response/);
});
