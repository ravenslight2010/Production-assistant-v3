import test from "node:test";
import assert from "node:assert/strict";
import {
  applyScheduleCommand,
  ScheduleValidationError,
  calculateScheduleTimeline,
  centralDate,
  emptySchedule,
  estimateScheduleRunDurationSec,
  isValidProductionDate,
  normalizeSchedule,
  SCHEDULE_TIME_ZONE,
  zonedWallTimeToEpoch,
} from "./schedule-planning.mjs";

const product = {
  id: "88000000-0000-4000-8000-000000000101",
  productCode: "PRODUCT",
  productionSetupCode: "SETUP",
  runTemplateCode: "TEMPLATE",
  targetCases: 20,
  notes: "",
};
const template = {
  code: "TEMPLATE",
  values: { pizzasPerCase: 12, crustsPerCycle: 4, cycleSpeed: 2, freezerTime: 0 },
};

test("production dates are strict calendar dates", () => {
  assert.equal(isValidProductionDate("2028-02-29"), true);
  assert.equal(isValidProductionDate("2027-02-29"), false);
  assert.equal(isValidProductionDate("2027-2-09"), false);
});

test("production dates roll over at Central midnight rather than UTC midnight", () => {
  assert.equal(centralDate(new Date("2026-11-19T05:59:00.000Z")), "2026-11-18");
  assert.equal(centralDate(new Date("2026-11-19T06:00:00.000Z")), "2026-11-19");
});

test("Central wall-clock conversion respects daylight transitions", () => {
  const summer = zonedWallTimeToEpoch("2026-07-01", "06:00");
  assert.equal(new Date(summer).toISOString(), "2026-07-01T11:00:00.000Z");
  assert.equal(zonedWallTimeToEpoch("2026-03-08", "02:30"), undefined);
  const repeated = zonedWallTimeToEpoch("2026-11-01", "01:30");
  assert.equal(new Intl.DateTimeFormat("en-US", {
    timeZone: SCHEDULE_TIME_ZONE, hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).format(new Date(repeated)), "01:30");
});

test("schedule estimates use the shared baseline and keep missing durations unknown", () => {
  const duration = estimateScheduleRunDurationSec(product, template);
  assert.equal(Math.round(duration), Math.round(20 * 12 / (4 * 2 * 0.92) * 60));
  assert.equal(estimateScheduleRunDurationSec(product, { code: "TEMPLATE", values: { pizzasPerCase: 12 } }), undefined);
  assert.equal(estimateScheduleRunDurationSec(product, {
    code: "TEMPLATE",
    values: { pizzasPerCase: 12, crustsPerCycle: 4, cycleSpeed: 2, freezerTime: -1 },
  }), undefined);
});

test("unknown run duration blocks later estimates and the projected finish", () => {
  const second = { ...product, id: "88000000-0000-4000-8000-000000000102" };
  const schedule = normalizeSchedule({
    ...emptySchedule("2026-07-01"),
    runs: [product, second],
    breaks: [
      { slot: 1, enabled: true, runId: product.id },
      { slot: 2, enabled: false, runId: null },
      { slot: 3, enabled: false, runId: null },
    ],
    updatedAt: null,
  });
  const result = calculateScheduleTimeline(schedule, [template]);
  assert.equal(result.runs[0].startMs !== undefined, true);
  assert.equal(result.runs[1].startMs !== undefined, true);
  assert.equal(result.projectedFinishMs !== undefined, true);

  const missing = calculateScheduleTimeline(schedule, []);
  assert.equal(missing.runs[0].finishMs, undefined);
  assert.equal(missing.runs[1].startMs, undefined);
  assert.equal(missing.projectedFinishMs, undefined);
  assert.equal(missing.incomplete, true);
});

test("confirmed schedules validate advisory readiness and commands strip derived fields", () => {
  const confirmedRun = {
    ...product,
    carriedInCases: 2,
    effectiveTargetCases: 18,
    readinessWarnings: [{
      code: "dough_yield_unavailable",
      message: "Dough yield is unavailable. Review Product dough yield in Setup.",
      setupSection: "recipes",
    }],
  };
  const schedule = normalizeSchedule({
    ...emptySchedule("2026-07-01"),
    runs: [confirmedRun],
    updatedAt: "2026-07-01T12:00:00.000Z",
  });
  assert.equal(schedule.runs[0].readinessWarnings[0].code, "dough_yield_unavailable");
  assert.deepEqual(applyScheduleCommand(schedule, {
    type: "update", runId: product.id, changes: { notes: "Reviewed" },
  }).runs[0], { ...product, notes: "Reviewed" });
  assert.throws(() => normalizeSchedule({
    ...emptySchedule("2026-07-01"),
    runs: [{ ...confirmedRun, readinessWarnings: [{ code: "client_invented", message: "Bad", setupSection: "products" }] }],
    updatedAt: null,
  }), (error) => error.status === 502);
});

test("date-scoped commands preserve unrelated runs and unassign removed-run breaks", () => {
  const second = { ...product, id: "88000000-0000-4000-8000-000000000102" };
  const schedule = normalizeSchedule({
    ...emptySchedule("2026-07-01"),
    runs: [product, second],
    breaks: [
      { slot: 1, enabled: true, runId: product.id },
      { slot: 2, enabled: false, runId: null },
      { slot: 3, enabled: false, runId: null },
    ],
    updatedAt: null,
  });
  const changed = applyScheduleCommand(schedule, { type: "move", runId: second.id, toIndex: 0 });
  assert.deepEqual(changed.runs.map((run) => run.id), [second.id, product.id]);
  const removed = applyScheduleCommand(changed, { type: "remove", runId: product.id });
  assert.deepEqual(removed.runs.map((run) => run.id), [second.id]);
  assert.equal(removed.breaks[0].runId, null);
  const merged = applyScheduleCommand(removed, { type: "merge-import", runs: [product] });
  assert.deepEqual(merged.runs.map((run) => run.id), [second.id, product.id]);
  assert.deepEqual(applyScheduleCommand(merged, { type: "merge-import", runs: [product] }).runs, merged.runs);
});

test("reorder commands place listed runs first and keep unlisted runs in relative order", () => {
  const ids = ["88000000-0000-4000-8000-000000000101"];
  const runA = { ...product, id: "88000000-0000-4000-8000-000000000101" };
  const runB = { ...product, id: "88000000-0000-4000-8000-000000000102" };
  const runC = { ...product, id: "88000000-0000-4000-8000-000000000103" };
  const runD = { ...product, id: "88000000-0000-4000-8000-000000000104" };
  const schedule = normalizeSchedule({
    ...emptySchedule("2026-07-01"),
    runs: [runA, runB, runC, runD],
    breaks: [
      { slot: 1, enabled: true, runId: runB.id },
      { slot: 2, enabled: false, runId: null },
      { slot: 3, enabled: false, runId: null },
    ],
    updatedAt: null,
  });

  // Suggested order from the QA panel lists all run ids.
  const full = applyScheduleCommand(schedule, { type: "reorder", order: [runD.id, runC.id, runB.id, runA.id] });
  assert.deepEqual(full.runs.map((run) => run.id), [runD.id, runC.id, runB.id, runA.id]);
  assert.equal(full.breaks[0].runId, runB.id, "breaks are untouched by reorder");

  // Partial order: listed runs lead; unlisted runs keep relative order after.
  const partial = applyScheduleCommand(schedule, { type: "reorder", order: [runC.id] });
  assert.deepEqual(partial.runs.map((run) => run.id), [runC.id, runA.id, runB.id, runD.id]);

  // Idempotent when the current order is already suggested.
  const again = applyScheduleCommand(full, { type: "reorder", order: [runD.id, runC.id, runB.id, runA.id] });
  assert.deepEqual(again.runs.map((run) => run.id), [runD.id, runC.id, runB.id, runA.id]);

  // Validation: unknown ids, duplicates, non-string entries, and oversized lists are rejected.
  assert.throws(() => applyScheduleCommand(schedule, { type: "reorder", order: [runC.id, "88000000-0000-4000-8000-000000000199"] }), ScheduleValidationError);
  assert.throws(() => applyScheduleCommand(schedule, { type: "reorder", order: [runC.id, runC.id] }), ScheduleValidationError);
  assert.throws(() => applyScheduleCommand(schedule, { type: "reorder", order: [runC.id, 42] }), ScheduleValidationError);
  assert.throws(() => applyScheduleCommand(schedule, {
    type: "reorder",
    order: [runA.id, runB.id, runC.id, runD.id, "88000000-0000-4000-8000-000000000105"],
  }), ScheduleValidationError);
});
