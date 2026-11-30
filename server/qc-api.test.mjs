import assert from "node:assert/strict";
import { createServer } from "node:http";
import test from "node:test";
import { createQcApi } from "./qc-api.mjs";

const FACILITY_ID = "10000000-0000-4000-8000-000000000001";
const ACTOR_ID = "10000000-0000-4000-8000-000000000002";
const RUN_ID = "10000000-0000-4000-8000-000000000003";
const RECORD_ID = "10000000-0000-4000-8000-000000000004";
const REQUEST_ID = "10000000-0000-4000-8000-000000000005";
const RECORDER = {
  verified: true,
  facilityId: FACILITY_ID,
  actorId: ACTOR_ID,
  capabilities: ["record-qc"],
};
const MANAGER = { ...RECORDER, capabilities: ["record-qc", "manage-qc"] };
const TARGET = {
  targetKey: "dough-ball",
  kind: "weight",
  unit: "g",
  minimum: "250",
  maximum: "260",
  active: true,
  revision: 1,
  updatedBy: ACTOR_ID,
  updatedAt: "2026-11-25T12:00:00.000Z",
};
const LOT = {
  recordId: RECORD_ID,
  sequence: "1",
  runId: RUN_ID,
  kind: "lot",
  actorId: ACTOR_ID,
  relatedRecordId: null,
  recordedAt: "2026-11-25T12:00:00.000Z",
  details: { productCode: "FLOUR", lotNumber: "LOT-A", notes: "" },
};
const COMPONENT = {
  componentKey: "recipe:0:ingredient:0", componentType: "ingredient",
  recipeCode: "DOUGH", recipeName: "Dough", stationKey: "dough",
  productId: null, productCode: "FLOUR", productName: "Flour", quantity: "1", unit: "kg",
};
const COMPONENT_SNAPSHOT = {
  productionDate: "2026-11-25", source: "effective-plan", overlayRevision: 0,
  planCode: "PLAN-1", planName: "Plan 1",
};
const ALLERGEN_MAPPING = {
  componentKey: COMPONENT.componentKey, productCode: COMPONENT.productCode,
  status: "reviewed", allergens: ["wheat"],
};
const PLANNING_LIST_ID = "10000000-0000-4000-8000-000000000020";
const PLANNING_ITEM_ID = "10000000-0000-4000-8000-000000000021";
const PLANNING_DATE = "2035-01-06";
const PLANNING_ITEM = {
  itemId: PLANNING_ITEM_ID, position: 0, active: true, sourceKind: "applied-recipe",
  scheduleRunId: RUN_ID, recipeCode: "DOUGH", importId: null,
  sourceLabel: "PIZZA · SETUP · DOUGH — Dough", sourceCount: null, notes: "Film",
  currentReview: null, reviews: [],
};
const PLANNING_LIST = {
  listId: PLANNING_LIST_ID, productionDate: PLANNING_DATE, kind: "label", revision: 1,
  notes: "Upcoming", createdBy: ACTOR_ID, createdAt: "2026-11-25T12:00:00.000Z",
  updatedBy: ACTOR_ID, updatedAt: "2026-11-25T12:00:00.000Z", items: [PLANNING_ITEM],
};
const PLANNING = {
  productionDate: PLANNING_DATE,
  schedule: { revision: 7, runs: [{
    runId: RUN_ID, productCode: "PIZZA", productionSetupCode: "SETUP", targetCases: 20,
    recipes: [{ code: "DOUGH", name: "Dough" }],
  }] },
  committedImports: [], lists: [PLANNING_LIST],
};

function runRecord(kind, details, overrides = {}) {
  return { ...LOT, kind, details, ...overrides };
}

function dashboard(record = null, overrides = {}) {
  const records = record === null ? [] : Array.isArray(record) ? record : [record];
  return {
    run: { id: RUN_ID },
    highWaterMark: records.at(-1)?.sequence ?? "0",
    records,
    components: [COMPONENT],
    componentSnapshot: COMPONENT_SNAPSHOT,
    allergenMappings: [ALLERGEN_MAPPING],
    signOff: null,
    newEvidenceSinceSignOff: false,
    ...overrides,
  };
}

function accepted(record = LOT, replayed = false, overrides = {}) {
  return { outcome: "accepted", replayed, record, ...dashboard(record, overrides) };
}

async function withApi(t, {
  auth = MANAGER,
  csrf = true,
  query = async () => ({ rows: [{ result: dashboard() }] }),
  logger = () => {},
} = {}) {
  const calls = [];
  const pool = {
    async query(config) {
      calls.push(config);
      return query(config.text, config.values);
    },
  };
  const handler = createQcApi({
    pool,
    authenticate: async () => auth,
    verifyCsrf: async (request) => csrf && request.headers["x-csrf-token"] === "ok",
    logger,
  });
  const server = createServer(async (request, response) => {
    if (!await handler(request, response)) {
      response.writeHead(404, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ error: "Not found." }));
    }
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));
  return { baseUrl: `http://127.0.0.1:${server.address().port}`, calls };
}

function send(baseUrl, path, { method = "GET", body, rawBody, contentType = "application/json", csrf = true } = {}) {
  const hasBody = body !== undefined || rawBody !== undefined;
  return fetch(`${baseUrl}${path}`, {
    method,
    headers: hasBody || contentType !== null ? {
      ...(contentType === null ? {} : { "content-type": contentType }),
      ...(method === "POST" && csrf ? { "x-csrf-token": "ok" } : {}),
    } : {},
    body: rawBody ?? (body === undefined ? undefined : JSON.stringify(body)),
  });
}

function lotBody(requestId = REQUEST_ID) {
  return {
    requestId,
    runId: RUN_ID,
    details: { productCode: "FLOUR", lotNumber: "LOT-A", notes: "" },
  };
}

function planningBody(expectedRevision = 0) {
  return {
    requestId: REQUEST_ID, listId: PLANNING_LIST_ID, expectedRevision,
    details: {
      productionDate: PLANNING_DATE, kind: "label", notes: "Upcoming",
      items: [{
        itemId: PLANNING_ITEM_ID, sourceKind: "applied-recipe", scheduleRunId: RUN_ID,
        recipeCode: "DOUGH", importId: null, notes: "Film",
      }],
    },
  };
}

function planningReviewBody() {
  return {
    requestId: REQUEST_ID, listId: PLANNING_LIST_ID, itemId: PLANNING_ITEM_ID,
    expectedRevision: 1, details: { state: "reviewed", notes: "Checked" },
  };
}

test("QC reads and writes require verified capability-holding staff before database work", async (t) => {
  const anonymous = await withApi(t, { auth: null });
  assert.equal((await send(anonymous.baseUrl, "/api/v3/qc/targets")).status, 401);
  assert.equal(anonymous.calls.length, 0);

  const operator = await withApi(t, { auth: { ...RECORDER, capabilities: [] } });
  const read = await send(operator.baseUrl, `/api/v3/qc/runs/${RUN_ID}`);
  assert.equal(read.status, 403);
  const write = await send(operator.baseUrl, "/api/v3/qc/lots", { method: "POST", body: lotBody() });
  assert.equal(write.status, 403);
  assert.equal(operator.calls.length, 0);

  const recorder = await withApi(t, { auth: RECORDER });
  const target = await send(recorder.baseUrl, "/api/v3/qc/targets", {
    method: "POST",
    body: {
      requestId: REQUEST_ID,
      targetKey: "dough-ball",
      expectedRevision: 0,
      details: { kind: "weight", unit: "g", minimum: "250", maximum: "260", active: true },
    },
  });
  assert.equal(target.status, 403);
  assert.equal(recorder.calls.length, 0);
  for (const [path, body] of [
    ["/api/v3/qc/references", referenceBody()],
    [`/api/v3/qc/references/${REFERENCE_ID}/status`, referenceStatusBody()],
    ["/api/v3/qc/planning", planningBody()],
    ["/api/v3/qc/planning/review", planningReviewBody()],
  ]) {
    const denied = await send(recorder.baseUrl, path, { method: "POST", body });
    assert.equal(denied.status, 403, path);
  }
  assert.equal(recorder.calls.length, 0);
});

test("QC mutations require CSRF and non-reference reads reject query parameters", async (t) => {
  const denied = await withApi(t, { csrf: false });
  const response = await send(denied.baseUrl, "/api/v3/qc/lots", { method: "POST", body: lotBody(), csrf: false });
  assert.equal(response.status, 403);
  assert.deepEqual(await response.json(), { error: "Refresh your session before changing QC state." });
  assert.equal(denied.calls.length, 0);

  const queried = await send(denied.baseUrl, "/api/v3/qc/targets?facility=other");
  assert.equal(queried.status, 400);
  assert.equal(denied.calls.length, 0);
});

test("QC request envelopes and JSON bodies are strict and bounded", async (t) => {
  const api = await withApi(t);
  const cases = [
    ["/api/v3/qc/lots", { ...lotBody(), extra: true }, 400],
    ["/api/v3/qc/lots", { ...lotBody(), details: { productCode: "FLOUR" } }, 400],
    ["/api/v3/qc/targets", { requestId: REQUEST_ID }, 400],
    [`/api/v3/qc/cleaning-records/${RECORD_ID}/verification`, {
      requestId: REQUEST_ID, details: { status: "verified", notes: "" }, extra: true,
    }, 400],
    [`/api/v3/qc/runs/${RUN_ID}/sign-off`, { requestId: REQUEST_ID }, 400],
    ["/api/v3/qc/references", { ...referenceBody(), extra: true }, 400],
    ["/api/v3/qc/references", { ...referenceBody(), details: { kind: "label" } }, 400],
    [`/api/v3/qc/references/${RECORD_ID}/status`, { requestId: REQUEST_ID }, 400],
    ["/api/v3/qc/label-checks", { ...literalBody(), extra: true }, 400],
    ["/api/v3/qc/date-code-checks", { ...literalBody(), details: { subject: "Outer shipper" } }, 400],
    ["/api/v3/qc/planning", { ...planningBody(), extra: true }, 400],
    ["/api/v3/qc/planning/review", { ...planningReviewBody(), details: { state: "reviewed" } }, 400],
  ];
  for (const [path, body, status] of cases) {
    assert.equal((await send(api.baseUrl, path, { method: "POST", body })).status, status);
  }
  assert.equal((await send(api.baseUrl, "/api/v3/qc/lots", {
    method: "POST", rawBody: "{", contentType: "application/json",
  })).status, 400);
  assert.equal((await send(api.baseUrl, "/api/v3/qc/lots", {
    method: "POST", rawBody: "[]", contentType: "application/json",
  })).status, 400);
  assert.equal((await send(api.baseUrl, "/api/v3/qc/lots", {
    method: "POST", rawBody: JSON.stringify(lotBody()), contentType: "text/plain",
  })).status, 415);
  assert.equal((await send(api.baseUrl, "/api/v3/qc/lots", {
    method: "POST", rawBody: "", contentType: "application/json",
  })).status, 400);
  assert.equal((await send(api.baseUrl, "/api/v3/qc/lots", {
    method: "POST", rawBody: JSON.stringify({ padding: "x".repeat(33 * 1024) }), contentType: "application/json",
  })).status, 413);
  assert.equal(api.calls.length, 0);
});

test("QC route methods return explicit 405 responses with Allow headers", async (t) => {
  const api = await withApi(t);
  const recordRead = await send(api.baseUrl, "/api/v3/qc/lots");
  assert.equal(recordRead.status, 405);
  assert.equal(recordRead.headers.get("allow"), "POST");
  const dashboardWrite = await send(api.baseUrl, `/api/v3/qc/runs/${RUN_ID}`, {
    method: "POST", body: {},
  });
  assert.equal(dashboardWrite.status, 405);
  assert.equal(dashboardWrite.headers.get("allow"), "GET");
  const targetDelete = await send(api.baseUrl, "/api/v3/qc/targets", { method: "DELETE" });
  assert.equal(targetDelete.status, 405);
  assert.equal(targetDelete.headers.get("allow"), "GET, POST");
  const referenceDelete = await send(api.baseUrl, "/api/v3/qc/references", { method: "DELETE" });
  assert.equal(referenceDelete.status, 405);
  assert.equal(referenceDelete.headers.get("allow"), "GET, POST");
  for (const path of ["/api/v3/qc/planning", "/api/v3/qc/planning/review"]) {
    const planningDelete = await send(api.baseUrl, path, { method: "DELETE" });
    assert.equal(planningDelete.status, 405, path);
    assert.equal(planningDelete.headers.get("allow"), "GET, POST");
  }
  const referenceStatusRead = await send(api.baseUrl, `/api/v3/qc/references/${RECORD_ID}/status`);
  assert.equal(referenceStatusRead.status, 405);
  assert.equal(referenceStatusRead.headers.get("allow"), "POST");
  for (const path of ["/api/v3/qc/label-checks", "/api/v3/qc/date-code-checks"]) {
    const recordRead = await send(api.baseUrl, path);
    assert.equal(recordRead.status, 405, path);
    assert.equal(recordRead.headers.get("allow"), "POST");
  }
  const verificationRead = await send(api.baseUrl, `/api/v3/qc/cleaning-records/${RECORD_ID}/verification`);
  assert.equal(verificationRead.status, 405);
  assert.equal(verificationRead.headers.get("allow"), "POST");
  const signOffRead = await send(api.baseUrl, `/api/v3/qc/runs/${RUN_ID}/sign-off`);
  assert.equal(signOffRead.status, 405);
  assert.equal(signOffRead.headers.get("allow"), "POST");
  assert.equal(api.calls.length, 0);
});

test("QC dashboard, target, and lot routes return validated canonical responses", async (t) => {
  const api = await withApi(t, {
    query: async (sql) => ({ rows: [{ result: sql.includes("get_qc_targets") ? { targets: [TARGET] }
      : sql.includes("save_qc_target") ? { outcome: "accepted", replayed: false, target: TARGET, targets: [TARGET] }
        : sql.includes("record_qc_lot") ? accepted() : dashboard() }] }),
  });
  const empty = await send(api.baseUrl, `/api/v3/qc/runs/${RUN_ID}`);
  assert.equal(empty.status, 200);
  assert.deepEqual(await empty.json(), dashboard());
  const targets = await send(api.baseUrl, "/api/v3/qc/targets");
  assert.equal(targets.status, 200);
  assert.deepEqual(await targets.json(), { targets: [TARGET] });
  const savedTarget = await send(api.baseUrl, "/api/v3/qc/targets", {
    method: "POST",
    body: {
      requestId: REQUEST_ID,
      targetKey: "dough-ball",
      expectedRevision: 0,
      details: { kind: "weight", unit: "g", minimum: "250", maximum: "260", active: true },
    },
  });
  assert.equal(savedTarget.status, 200);
  assert.deepEqual(await savedTarget.json(), { outcome: "accepted", replayed: false, target: TARGET, targets: [TARGET] });
  const created = await send(api.baseUrl, "/api/v3/qc/lots", { method: "POST", body: lotBody() });
  assert.equal(created.status, 201);
  assert.deepEqual(await created.json(), accepted());
  assert.match(api.calls[3].text, /record_qc_lot/u);
  assert.equal(api.calls[3].query_timeout, 5_000);
});

test("QC exact record replay returns 200 and stale target review returns canonical 409", async (t) => {
  const api = await withApi(t, {
    query: async (sql) => ({ rows: [{ result: sql.includes("record_qc_lot") ? accepted(LOT, true)
      : { outcome: "conflict", replayed: false, targets: [{ ...TARGET, revision: 2 }] } }] }),
  });
  const replay = await send(api.baseUrl, "/api/v3/qc/lots", { method: "POST", body: lotBody() });
  assert.equal(replay.status, 200);
  assert.equal((await replay.json()).replayed, true);
  const conflict = await send(api.baseUrl, "/api/v3/qc/targets", {
    method: "POST",
    body: {
      requestId: REQUEST_ID,
      targetKey: "dough-ball",
      expectedRevision: 1,
      details: { kind: "weight", unit: "g", minimum: "251", maximum: "260", active: true },
    },
  });
  assert.equal(conflict.status, 409);
  assert.deepEqual(await conflict.json(), {
    outcome: "conflict", replayed: false, targets: [{ ...TARGET, revision: 2 }],
  });
});

test("weight and Brix endpoints preserve their distinct command contracts", async (t) => {
  const weight = {
    ...LOT,
    kind: "weight-check",
    details: {
      phase: "pre-run", value: "255", unit: "g", targetKey: "dough-ball", notes: "",
      target: TARGET, outcome: "pass", notEvaluatedReason: null,
    },
  };
  const brix = {
    ...LOT,
    kind: "brix-check",
    details: {
      phase: null, value: "5.5", unit: "brix", targetKey: null, notes: "",
      target: null, outcome: "not-evaluated", notEvaluatedReason: "no-reviewed-target",
    },
  };
  const api = await withApi(t, {
    query: async (sql) => ({ rows: [{ result: accepted(sql.includes("weight") ? weight : brix) }] }),
  });
  const weightResponse = await send(api.baseUrl, "/api/v3/qc/weight-checks", {
    method: "POST",
    body: {
      requestId: REQUEST_ID, runId: RUN_ID,
      details: { phase: "pre-run", value: "255", unit: "g", targetKey: "dough-ball", notes: "" },
    },
  });
  assert.equal(weightResponse.status, 201);
  const brixResponse = await send(api.baseUrl, "/api/v3/qc/brix-checks", {
    method: "POST",
    body: {
      requestId: "10000000-0000-4000-8000-000000000006", runId: RUN_ID,
      details: { phase: null, value: "5.5", unit: "brix", targetKey: null, notes: "" },
    },
  });
  assert.equal(brixResponse.status, 201);
  assert.match(api.calls[0].text, /record_qc_weight_check/u);
  assert.match(api.calls[1].text, /record_qc_brix_check/u);
});

test("QC run verification routes preserve their five command contracts", async (t) => {
  const componentCheck = runRecord("component-check", {
    componentKey: COMPONENT.componentKey, presence: "present", notes: "Identity confirmed",
    component: COMPONENT, componentSnapshot: COMPONENT_SNAPSHOT,
  });
  const allergenReview = runRecord("allergen-review", {
    componentKey: COMPONENT.componentKey, stagingStatus: "staged", notes: "Staged separately",
    component: COMPONENT, componentSnapshot: COMPONENT_SNAPSHOT, allergenMapping: ALLERGEN_MAPPING,
  });
  const cleaning = runRecord("cleaning", { area: "Mixer 1", status: "cleaned", notes: "Rinsed" }, {
    recordId: "10000000-0000-4000-8000-000000000006",
  });
  const verification = runRecord("cleaning-verification", { status: "verified", notes: "Confirmed" }, {
    recordId: "10000000-0000-4000-8000-000000000007", sequence: "2", relatedRecordId: cleaning.recordId,
  });
  const signOff = runRecord("sign-off", { highWaterMark: "2" }, {
    recordId: "10000000-0000-4000-8000-000000000008", sequence: "3",
  });
  const signOffState = {
    signOff: {
      recordId: signOff.recordId, actorId: ACTOR_ID,
      highWaterMark: "2", signedAt: signOff.recordedAt,
    },
  };
  const api = await withApi(t, {
    query: async (sql) => ({ rows: [{ result:
      sql.includes("record_qc_component_check") ? accepted(componentCheck)
        : sql.includes("record_qc_allergen_review") ? accepted(allergenReview)
          : sql.includes("record_qc_cleaning") ? accepted(cleaning)
            : sql.includes("verify_qc_cleaning") ? accepted(verification)
              : accepted(signOff, false, signOffState) }] }),
  });
  const requests = [
    ["/api/v3/qc/component-checks", {
      requestId: REQUEST_ID, runId: RUN_ID,
      details: { componentKey: COMPONENT.componentKey, presence: "present", notes: "Identity confirmed" },
    }],
    ["/api/v3/qc/allergen-reviews", {
      requestId: REQUEST_ID, runId: RUN_ID,
      details: { componentKey: COMPONENT.componentKey, stagingStatus: "staged", notes: "Staged separately" },
    }],
    ["/api/v3/qc/cleaning-records", {
      requestId: REQUEST_ID, runId: RUN_ID,
      details: { area: "Mixer 1", status: "cleaned", notes: "Rinsed" },
    }],
    [`/api/v3/qc/cleaning-records/${cleaning.recordId}/verification`, {
      requestId: REQUEST_ID, details: { status: "verified", notes: "Confirmed" },
    }],
    [`/api/v3/qc/runs/${RUN_ID}/sign-off`, { requestId: REQUEST_ID, expectedHighWaterMark: "2" }],
  ];
  for (const [path, body] of requests) {
    const response = await send(api.baseUrl, path, { method: "POST", body });
    assert.equal(response.status, 201, path);
    assert.equal((await response.json()).outcome, "accepted");
  }
  assert.match(api.calls[0].text, /record_qc_component_check/u);
  assert.match(api.calls[1].text, /record_qc_allergen_review/u);
  assert.match(api.calls[2].text, /record_qc_cleaning/u);
  assert.match(api.calls[3].text, /verify_qc_cleaning/u);
  assert.equal(api.calls[3].values[3], cleaning.recordId);
  assert.match(api.calls[4].text, /sign_off_qc_run/u);
  assert.equal(api.calls[4].values[4], "2");

  const replayApi = await withApi(t, {
    query: async () => ({ rows: [{ result: accepted(signOff, true, signOffState) }] }),
  });
  const replay = await send(replayApi.baseUrl, `/api/v3/qc/runs/${RUN_ID}/sign-off`, {
    method: "POST", body: { requestId: REQUEST_ID, expectedHighWaterMark: "2" },
  });
  assert.equal(replay.status, 200);
  assert.equal((await replay.json()).replayed, true);

  const conflictApi = await withApi(t, {
    query: async () => ({ rows: [{ result: {
      outcome: "conflict", replayed: false, expectedHighWaterMark: "1",
      ...dashboard(signOff, signOffState),
    } }] }),
  });
  const conflict = await send(conflictApi.baseUrl, `/api/v3/qc/runs/${RUN_ID}/sign-off`, {
    method: "POST", body: { requestId: REQUEST_ID, expectedHighWaterMark: "1" },
  });
  assert.equal(conflict.status, 409);
  assert.equal((await conflict.json()).highWaterMark, "3");
});

test("unexpected QC failures return safe JSON and logs exclude request and operational details", async (t) => {
  const logs = [];
  const api = await withApi(t, {
    query: async () => { throw new Error("private SQL and LOT-A must not escape"); },
    logger: (entry) => logs.push(entry),
  });
  const response = await send(api.baseUrl, "/api/v3/qc/lots", { method: "POST", body: lotBody() });
  assert.equal(response.status, 500);
  assert.deepEqual(await response.json(), { error: "The QC request could not be completed. Refresh and try again." });
  assert.equal(logs.length, 1);
  assert.equal(logs[0].event, "v3.qc.request_failed");
  assert.equal(logs[0].route, "qc.record");
  assert.equal(logs[0].errorName, "Error");
  assert.deepEqual(Object.keys(logs[0]).sort(), ["errorName", "event", "method", "requestId", "route"]);
  assert.ok(!JSON.stringify(logs).includes("LOT-A"));
  assert.ok(!JSON.stringify(logs).includes("private SQL"));
});

test("malformed QC storage responses fail closed with a safe 502", async (t) => {
  const api = await withApi(t, { query: async () => ({ rows: [{ result: { targets: [{ unexpected: true }] } }] }) });
  const response = await send(api.baseUrl, "/api/v3/qc/targets");
  assert.equal(response.status, 502);
  assert.deepEqual(await response.json(), { error: "QC storage returned an invalid response." });
});


const REFERENCE_ID = "10000000-0000-4000-8000-000000000009";
const REFERENCE_VERSION = {
  referenceId: REFERENCE_ID, kind: "label", subject: "Outer shipper", text: "KEEP FROZEN",
  revision: 1, status: "active", updatedBy: ACTOR_ID, updatedAt: "2026-11-25T12:00:00.000Z",
};
const REFERENCE = {
  ...REFERENCE_VERSION, createdBy: ACTOR_ID, createdAt: REFERENCE_VERSION.updatedAt,
  versions: [REFERENCE_VERSION],
};

function referenceBody() {
  return {
    requestId: REQUEST_ID, referenceId: REFERENCE_ID, expectedRevision: 0,
    details: { kind: "label", subject: "Outer shipper", text: "KEEP FROZEN" },
  };
}

function referenceStatusBody() {
  return { requestId: REQUEST_ID, expectedRevision: 1, status: "withdrawn" };
}

function literalBody() {
  return {
    requestId: REQUEST_ID, runId: RUN_ID,
    details: {
      subject: "Outer shipper", observedText: "KEEP FROZEN", referenceId: REFERENCE_ID,
      expectedReferenceRevision: 1, notes: "",
    },
  };
}

function literalRecord(kind = "label-check", replayed = false) {
  const item = runRecord(kind, {
    subject: "Outer shipper", observedText: "KEEP FROZEN", referenceId: REFERENCE_ID,
    expectedReferenceRevision: 1, notes: "", comparison: "literal-nfc-trim",
    reference: kind === "date-code-check" ? { ...REFERENCE_VERSION, kind: "date-code" } : REFERENCE_VERSION,
    outcome: "pass", notEvaluatedReason: null,
  });
  return accepted(item, replayed);
}

test("QC reference listing supports bounded filters and rejects unsupported or repeated fields", async (t) => {
  const api = await withApi(t, {
    query: async () => ({ rows: [{ result: { references: [REFERENCE], nextCursor: null } }] }),
  });
  const response = await send(api.baseUrl,
    "/api/v3/qc/references?kind=label&status=active&query=Outer%20shipper&cursor=T3V0ZXI.10000000-0000-4000-8000-000000000009");
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { references: [REFERENCE], nextCursor: null });
  assert.match(api.calls[0].text, /list_qc_references/u);
  assert.deepEqual(JSON.parse(api.calls[0].values[1]), { kind: "label", status: "active", query: "Outer shipper" });
  assert.equal(api.calls[0].values[2], "T3V0ZXI.10000000-0000-4000-8000-000000000009");
  for (const path of [
    "/api/v3/qc/references?facility=other",
    "/api/v3/qc/references?kind=label&kind=date-code",
    "/api/v3/qc/references?kind=other",
    "/api/v3/qc/references?cursor=bad",
  ]) assert.equal((await send(api.baseUrl, path)).status, 400, path);
  assert.equal(api.calls.length, 1);
  const recorder = await withApi(t, { auth: RECORDER,
    query: async () => ({ rows: [{ result: { references: [], nextCursor: null } }] }) });
  assert.equal((await send(recorder.baseUrl, "/api/v3/qc/references")).status, 200);
});

test("QC reference publish and status routes return accepted, replayed, and canonical conflict responses", async (t) => {
  const withdrawnVersion = { ...REFERENCE_VERSION, revision: 2, status: "withdrawn" };
  const withdrawn = { ...REFERENCE, ...withdrawnVersion, versions: [withdrawnVersion, REFERENCE_VERSION] };
  const api = await withApi(t, {
    query: async (sql) => ({ rows: [{ result: sql.includes("publish_qc_reference")
      ? { outcome: "accepted", replayed: false, reference: REFERENCE, references: [REFERENCE], nextCursor: null }
      : { outcome: "accepted", replayed: true, reference: withdrawn, references: [withdrawn], nextCursor: null } }] }),
  });
  const published = await send(api.baseUrl, "/api/v3/qc/references", { method: "POST", body: referenceBody() });
  assert.equal(published.status, 200);
  assert.equal((await published.json()).reference.referenceId, REFERENCE_ID);
  const status = await send(api.baseUrl, `/api/v3/qc/references/${REFERENCE_ID}/status`, {
    method: "POST", body: referenceStatusBody(),
  });
  assert.equal(status.status, 200);
  assert.equal((await status.json()).replayed, true);
  assert.deepEqual(api.calls[1].values.slice(3), [REFERENCE_ID, 1, "withdrawn"]);

  const conflictApi = await withApi(t, {
    query: async () => ({ rows: [{ result: {
      outcome: "conflict", replayed: false, references: [withdrawn], nextCursor: null,
    } }] }),
  });
  for (const [path, body] of [
    ["/api/v3/qc/references", { ...referenceBody(), expectedRevision: 1 }],
    [`/api/v3/qc/references/${REFERENCE_ID}/status`, referenceStatusBody()],
  ]) {
    const conflict = await send(conflictApi.baseUrl, path, { method: "POST", body });
    assert.equal(conflict.status, 409, path);
    assert.deepEqual(await conflict.json(), {
      outcome: "conflict", replayed: false, references: [withdrawn], nextCursor: null,
    });
  }
});

test("QC label and date-code routes return 201 for evidence and 200 for exact replay", async (t) => {
  const api = await withApi(t, {
    query: async (sql) => ({ rows: [{ result: literalRecord(
      sql.includes("date_code") ? "date-code-check" : "label-check",
      sql.includes("date_code"),
    ) }] }),
  });
  const created = await send(api.baseUrl, "/api/v3/qc/label-checks", { method: "POST", body: literalBody() });
  assert.equal(created.status, 201);
  assert.equal((await created.json()).record.kind, "label-check");
  assert.match(api.calls[0].text, /record_qc_label_check/u);
  const replayed = await send(api.baseUrl, "/api/v3/qc/date-code-checks", { method: "POST", body: literalBody() });
  assert.equal(replayed.status, 200);
  assert.equal((await replayed.json()).replayed, true);
  assert.match(api.calls[1].text, /record_qc_date_code_check/u);
  assert.equal(api.calls[1].query_timeout, 5_000);
});

test("QC planning reads enforce exact dates and bounded review filters", async (t) => {
  const reviewItem = {
    ...PLANNING_ITEM, listId: PLANNING_LIST_ID, productionDate: PLANNING_DATE,
    kind: "label", listRevision: 1,
  };
  const api = await withApi(t, {
    query: async (sql) => ({ rows: [{ result: sql.includes("list_qc_planning_review")
      ? { productionDate: PLANNING_DATE, items: [reviewItem] } : PLANNING }] }),
  });
  const planning = await send(api.baseUrl, `/api/v3/qc/planning?productionDate=${PLANNING_DATE}`);
  assert.equal(planning.status, 200);
  assert.deepEqual(await planning.json(), PLANNING);
  assert.match(api.calls[0].text, /get_qc_planning/u);
  assert.deepEqual(api.calls[0].values, [ACTOR_ID, PLANNING_DATE]);
  const review = await send(api.baseUrl,
    `/api/v3/qc/planning/review?productionDate=${PLANNING_DATE}&kind=label&state=pending&query=Film`);
  assert.equal(review.status, 200);
  assert.deepEqual(await review.json(), { productionDate: PLANNING_DATE, items: [reviewItem] });
  assert.deepEqual(api.calls[1].values, [ACTOR_ID, PLANNING_DATE, "label", "pending", "Film"]);
  for (const path of [
    "/api/v3/qc/planning",
    "/api/v3/qc/planning?productionDate=2035-02-30",
    "/api/v3/qc/planning?productionDate=2035-01-06&facility=other",
    "/api/v3/qc/planning?productionDate=2035-01-06&productionDate=2035-01-07",
    "/api/v3/qc/planning/review?productionDate=2035-01-06&kind=other",
    "/api/v3/qc/planning/review?productionDate=2035-01-06&state=other",
  ]) assert.equal((await send(api.baseUrl, path)).status, 400, path);
  assert.equal(api.calls.length, 2);
});

test("QC planning writes distinguish creation, update, replay, and canonical conflicts", async (t) => {
  const accepted = { outcome: "accepted", replayed: false, list: PLANNING_LIST };
  const api = await withApi(t, {
    query: async (sql) => ({ rows: [{ result: sql.includes("review_qc_planning_item")
      ? accepted : { ...accepted, replayed: sql.includes("save_qc_planning_list") && false } }] }),
  });
  const created = await send(api.baseUrl, "/api/v3/qc/planning", { method: "POST", body: planningBody() });
  assert.equal(created.status, 201);
  assert.match(api.calls[0].text, /save_qc_planning_list/u);
  const reviewed = await send(api.baseUrl, "/api/v3/qc/planning/review", {
    method: "POST", body: planningReviewBody(),
  });
  assert.equal(reviewed.status, 201);
  assert.match(api.calls[1].text, /review_qc_planning_item/u);
  assert.deepEqual(api.calls[1].values.slice(3, 6), [PLANNING_LIST_ID, PLANNING_ITEM_ID, 1]);

  const replayApi = await withApi(t, {
    query: async () => ({ rows: [{ result: { ...accepted, replayed: true } }] }),
  });
  for (const [path, body] of [
    ["/api/v3/qc/planning", planningBody()],
    ["/api/v3/qc/planning/review", planningReviewBody()],
  ]) {
    const replay = await send(replayApi.baseUrl, path, { method: "POST", body });
    assert.equal(replay.status, 200, path);
    assert.equal((await replay.json()).replayed, true);
  }
  const updateApi = await withApi(t, {
    query: async () => ({ rows: [{ result: accepted }] }),
  });
  const updated = await send(updateApi.baseUrl, "/api/v3/qc/planning", { method: "POST", body: planningBody(1) });
  assert.equal(updated.status, 200);

  const conflictApi = await withApi(t, {
    query: async () => ({ rows: [{ result: {
      outcome: "conflict", replayed: false, list: { ...PLANNING_LIST, revision: 2 },
    } }] }),
  });
  for (const [path, body] of [
    ["/api/v3/qc/planning", planningBody(1)],
    ["/api/v3/qc/planning/review", planningReviewBody()],
  ]) {
    const conflict = await send(conflictApi.baseUrl, path, { method: "POST", body });
    assert.equal(conflict.status, 409, path);
    assert.equal((await conflict.json()).list.revision, 2);
  }
});

test("Every new QC mutation enforces CSRF before reading or writing", async (t) => {
  const api = await withApi(t, { csrf: false });
  for (const [path, body] of [
    ["/api/v3/qc/references", referenceBody()],
    [`/api/v3/qc/references/${REFERENCE_ID}/status`, referenceStatusBody()],
    ["/api/v3/qc/label-checks", literalBody()],
    ["/api/v3/qc/date-code-checks", literalBody()],
    ["/api/v3/qc/planning", planningBody()],
    ["/api/v3/qc/planning/review", planningReviewBody()],
  ]) {
    const response = await send(api.baseUrl, path, { method: "POST", body, csrf: false });
    assert.equal(response.status, 403, path);
  }
  assert.equal(api.calls.length, 0);
});
