import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { tmpdir } from "node:os";
import test from "node:test";
import * as XLSX from "xlsx";
import { projectCombinedSetupReview } from "./combined-setup-review.mjs";
import {
  buildPrivateSourceCorpusManifest,
  PRIVATE_SOURCE_CORPUS_MANIFEST_VERSION,
} from "./private-source-corpus.mjs";
import { parseScheduleWorkbook } from "./schedule-workbook-import.mjs";
import { parseSourceWorkbook } from "./source-workbook-import.mjs";
import { calculateStationMetrics } from "./station-workflows.mjs";
import {
  parseDoughCapacityWorkbook,
  parseShippingCapacityWorkbook,
} from "./workbook-capacity-import.mjs";

// These are generated public fixtures, not substitutes for private-corpus qualification.
function makeWorkbook(sheets) {
  const workbook = XLSX.utils.book_new();
  for (const [name, rows] of sheets) {
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(rows), name);
  }
  return XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });
}

function fixture(relativePath, family, sourceFamily, sheets) {
  return { relativePath, family, sourceFamily, bytes: makeWorkbook(sheets) };
}

const FIXTURES = Object.freeze([
  fixture("specs/public-profiles.xlsx", "specs", "spec-sheets", [["Profiles", [
    ["Brand", "Flavor", "Dough Recipe", "Sauce Recipe", "Sauce oz/pizza"],
    ["Public Brand", "Classic", "Public Dough", "Public Sauce", 3.5],
  ]]]),
  fixture("sauce/public-sauce.xlsx", "sauce", "sauce-guides", [["Sauce", [
    ["", "Public Sauce Procedure"],
    ["", "Ingredients:"],
    ["", "Water", 10, "lbs"],
    ["", "Base", 5, "lbs"],
  ]]]),
  fixture("mix/public-premix.xlsx", "mix", "premix-sheets",
    ["Public Dough", "Public Sauce", "Public Cheese Mix"].map((name) => [name, [
      [name],
      ["", "Per Pizza", "Per Batch"],
      ["Flour", 0.5, 10],
      ["Total", 0.5, 10],
    ]])),
  fixture("cheese/public-cheese.xlsx", "cheese", "cheese-mix-specs", [["Public Brand", [
    ["Public Cheese Specs"],
    ["All Varieties: Public Cheese Mix"],
    ["Public Cheese Mix"],
    ["For 1st Cheese Applicator"],
    ["", "LBS"],
    ["Mozzarella", 20],
    ["Total", 20],
  ]]]),
  fixture("schedule/public-schedule.xlsx", "schedule", null, [["Plan", [
    ["Brand", "Flavor", "Cases Planned", "Notes"],
    ["Public Brand", "Classic", 24, "Public note"],
  ]]]),
  fixture("dough/public-dough.xlsx", "dough", null, [["Procedure", [
    ["Customer", "OZ", "LBS", "YIELD", "PER TRAY"],
    ["Public Dough", 8, 300, 600, 80],
  ]]]),
  fixture("shipping/public-shipping.xlsx", "shipping", null, [["Shipping", [
    ["Pizza", "Notes", "Pizzas/CS"],
    ["Public Brand", "", 12],
  ]]]),
]);

function sourceFixture(sourceFamily) {
  return FIXTURES.find((item) => item.sourceFamily === sourceFamily);
}

function parseSource(sourceFamily) {
  const item = sourceFixture(sourceFamily);
  return parseSourceWorkbook(sourceFamily, item.bytes, path.basename(item.relativePath));
}

function writeCorpus(t) {
  const root = mkdtempSync(path.join(tmpdir(), "v3-public-generated-corpus-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const item of FIXTURES) {
    const destination = path.join(root, ...item.relativePath.split("/"));
    mkdirSync(path.dirname(destination), { recursive: true });
    writeFileSync(destination, item.bytes);
  }
  return root;
}

function combinedImport(item, index) {
  const parsed = parseSource(item.sourceFamily);
  return {
    importId: `00000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
    revision: 1,
    family: parsed.targetFamily,
    status: "staged",
    sourceSummary: {
      sourceFamily: item.sourceFamily,
      sourceSha256: parsed.fileSha256,
      parserVersion: parsed.parserVersion,
      sourceRows: parsed.sourceRows,
      importedRows: parsed.proposedRows,
      skippedRows: parsed.skippedRows,
      unresolvedRows: parsed.unresolvedRows.length,
    },
    records: parsed.records.map((entry) => ({
      ...entry.record,
      source: { workbook: path.basename(item.relativePath), cell: entry.source },
      sourceDetails: entry.sourceDetails ?? null,
    })),
  };
}

test("public generated corpus manifest accounts for every workbook byte and family", (t) => {
  const root = writeCorpus(t);
  const manifest = buildPrivateSourceCorpusManifest(root);
  const ordered = [...FIXTURES].sort((left, right) => left.relativePath.localeCompare(right.relativePath));
  const corpusHash = createHash("sha256");
  for (const item of ordered) {
    const sha256 = createHash("sha256").update(item.bytes).digest("hex");
    corpusHash.update(item.relativePath);
    corpusHash.update("\0");
    corpusHash.update(sha256);
    corpusHash.update("\0");
  }
  corpusHash.update("complete");
  assert.deepEqual(manifest, {
    schemaVersion: PRIVATE_SOURCE_CORPUS_MANIFEST_VERSION,
    corpusSha256: corpusHash.digest("hex"),
    fileCount: 7,
    totalBytes: FIXTURES.reduce((total, item) => total + item.bytes.byteLength, 0),
    families: { cheese: 1, dough: 1, mix: 1, sauce: 1, schedule: 1, shipping: 1, specs: 1 },
    formats: { ".xlsx": 7 },
    files: ordered.map((item) => ({
      path: item.relativePath,
      family: item.family,
      format: ".xlsx",
      bytes: item.bytes.byteLength,
      sha256: createHash("sha256").update(item.bytes).digest("hex"),
    })),
  });
  assert.deepEqual(buildPrivateSourceCorpusManifest(root), manifest);
});

test("public generated parser expectations retain source counts and cross-workbook relationships", (t) => {
  const root = writeCorpus(t);
  const manifest = buildPrivateSourceCorpusManifest(root);
  const spec = parseSource("spec-sheets");
  const sauce = parseSource("sauce-guides");
  const premix = parseSource("premix-sheets");
  const cheese = parseSource("cheese-mix-specs");
  assert.deepEqual([spec, sauce, premix, cheese].map((parsed) => ({
    sourceRows: parsed.sourceRows,
    proposedRows: parsed.proposedRows,
    skippedRows: parsed.skippedRows,
    unresolvedRows: parsed.unresolvedRows.length,
  })), [
    { sourceRows: 1, proposedRows: 1, skippedRows: 0, unresolvedRows: 0 },
    { sourceRows: 1, proposedRows: 1, skippedRows: 0, unresolvedRows: 1 },
    { sourceRows: 3, proposedRows: 3, skippedRows: 3, unresolvedRows: 0 },
    { sourceRows: 1, proposedRows: 1, skippedRows: 0, unresolvedRows: 0 },
  ]);
  for (const item of FIXTURES.filter((entry) => entry.sourceFamily)) {
    const parsed = parseSource(item.sourceFamily);
    assert.equal(parsed.fileSha256, manifest.files.find((file) => file.path === item.relativePath).sha256);
  }

  const specValues = spec.records[0].record.data.values;
  assert.equal(specValues.frontlineRecipeName, sauce.records[0].record.data.values.frontlineRecipeName);
  assert.ok(premix.records.some((entry) => entry.record.name === specValues.frontlineRecipeName));
  assert.ok(premix.records.some((entry) => entry.record.name === specValues.doughRecipeName));
  assert.ok(premix.records.some((entry) => entry.record.name === cheese.records[0].record.data.values.app1CheeseRecipeName));
  const dough = parseDoughCapacityWorkbook(
    FIXTURES.find((item) => item.family === "dough").bytes, "public-dough.xlsx",
  );
  assert.ok(dough.rows.some((row) => row.name === specValues.doughRecipeName));
});

test("public generated combined projection is deterministic and preserves canonical citations", () => {
  const sourceItems = FIXTURES.filter((item) => item.sourceFamily);
  const imports = sourceItems.map(combinedImport);
  const input = {
    id: "10000000-0000-4000-8000-000000000001",
    createdBy: "20000000-0000-4000-8000-000000000001",
    createdAt: "2026-11-29T00:00:00.000Z",
    imports,
    currentRecords: [],
  };
  const projected = projectCombinedSetupReview(input);
  assert.deepEqual(projectCombinedSetupReview({ ...input, imports: [...imports].reverse() }), projected);
  assert.deepEqual(projected.summary, {
    imports: 4,
    records: 6,
    fills: projected.entries.length,
    matches: 0,
    mismatches: 0,
    conflicts: 0,
    missingDependencies: 0,
    unresolvedIdentities: 0,
  });
  assert.deepEqual(projected.imports.map((item) => item.sourceSummary.sourceFamily), [
    "spec-sheets", "sauce-guides", "premix-sheets", "cheese-mix-specs",
  ]);
  for (const entry of projected.entries) {
    assert.equal(entry.disposition, "fill");
    assert.equal(entry.requiresDecision, false);
    for (const proposal of entry.proposals) {
      const sourceItem = sourceItems.find((item) => item.sourceFamily === proposal.sourceFamily);
      assert.equal(proposal.sourceSha256, createHash("sha256").update(sourceItem.bytes).digest("hex"));
      assert.equal(proposal.source.workbook, path.basename(sourceItem.relativePath));
      assert.ok(proposal.source.cell);
      assert.ok(proposal.importId && proposal.revision === 1 && proposal.parserVersion);
    }
  }
});

test("public generated schedule corpus preserves exact rows, errors, and skips", () => {
  const item = FIXTURES.find((entry) => entry.family === "schedule");
  const parsed = parseScheduleWorkbook(item.bytes, { fileName: "public-schedule.xlsx", today: "2026-11-29" });
  assert.equal(parsed.fileName, "public-schedule.xlsx");
  assert.equal(parsed.multiDay, false);
  assert.deepEqual(parsed.rows, [{
    rowNumber: 2,
    sheet: "Plan",
    date: null,
    brand: "Public Brand",
    flavor: "Classic",
    targetCases: 24,
    notes: "Public note",
    sourceCells: { brand: "A2", flavor: "B2", targetCases: "C2" },
    sourceRow: 2,
  }]);
  assert.deepEqual(parsed.errors, []);
  assert.deepEqual(parsed.skipped, []);

  const unsupported = parseScheduleWorkbook(makeWorkbook([["Other", [["Flavor", "Units"], ["Classic", 10]]]]), {
    fileName: "public-unsupported.xlsx",
    today: "2026-11-29",
  });
  assert.deepEqual(unsupported.rows, []);
  assert.deepEqual(unsupported.skipped, []);
  assert.equal(unsupported.errors.length, 1);
  assert.match(unsupported.errors[0].message, /supported V1 flat headers/u);
});

test("public generated non-schedule source pins support deterministic station calculations", (t) => {
  const root = writeCorpus(t);
  const manifest = buildPrivateSourceCorpusManifest(root);
  const doughItem = FIXTURES.find((item) => item.family === "dough");
  const shippingItem = FIXTURES.find((item) => item.family === "shipping");
  const dough = parseDoughCapacityWorkbook(doughItem.bytes, "public-dough.xlsx");
  const shipping = parseShippingCapacityWorkbook(shippingItem.bytes, "public-shipping.xlsx");
  for (const [item, parsed] of [[doughItem, dough], [shippingItem, shipping]]) {
    assert.equal(parsed.fileSha256, manifest.files.find((file) => file.path === item.relativePath).sha256);
  }
  const run = {
    setupSnapshot: { label: "Public generated run", targetCases: 120 },
    doughCapacity: {
      status: "available",
      doughballYield: dough.rows[0].doughballYield,
      pizzasPerCase: shipping.rows[0].pizzasPerCase,
    },
  };
  assert.deepEqual(calculateStationMetrics({
    stationKey: "dough",
    run,
    state: { progress: { casesProduced: 25, batchesMade: 1 } },
  }), {
    targetCases: 120,
    casesProduced: 25,
    casesRemaining: 95,
    casesPerBatch: 50,
    batchesNeeded: 3,
    batchesRemaining: 2,
  });
  assert.deepEqual(calculateStationMetrics({
    stationKey: "packaging",
    run,
    state: { inputs: { casesPerSkid: 48 }, progress: { casesPacked: 98 } },
  }), {
    targetCases: 120,
    casesPacked: 98,
    casesRemaining: 22,
    skidsNeeded: 3,
    completedSkids: 2,
    casesOnCurrentSkid: 2,
  });
});

test("public generated dough and shipping corpus preserves exact values and source cells", () => {
  const doughItem = FIXTURES.find((item) => item.family === "dough");
  const dough = parseDoughCapacityWorkbook(doughItem.bytes, "public-dough.xlsx");
  assert.equal(dough.fileName, "public-dough.xlsx");
  assert.equal(dough.fileSha256, createHash("sha256").update(doughItem.bytes).digest("hex"));
  assert.equal(dough.rows.length, 1);
  assert.match(dough.rows[0].sourceKey, /^[a-f\d]{64}$/u);
  assert.deepEqual({ ...dough.rows[0], sourceKey: "generated-source-key" }, {
    sourceKey: "generated-source-key",
    name: "Public Dough",
    doughballYield: 600,
    doughballWeightOz: 8,
    doughballsPerTray: 80,
    source: {
      family: "dough-procedure",
      fileName: "public-dough.xlsx",
      sheetName: "Procedure",
      row: 2,
      labelCell: "Procedure!A2",
      doughballWeightCell: "Procedure!B2",
      yieldCell: "Procedure!D2",
      traysCell: "Procedure!E2",
      displayedYield: "600",
    },
  });

  const shippingItem = FIXTURES.find((item) => item.family === "shipping");
  const shipping = parseShippingCapacityWorkbook(shippingItem.bytes, "public-shipping.xlsx");
  assert.equal(shipping.fileName, "public-shipping.xlsx");
  assert.equal(shipping.fileSha256, createHash("sha256").update(shippingItem.bytes).digest("hex"));
  assert.equal(shipping.rows.length, 1);
  assert.match(shipping.rows[0].sourceKey, /^[a-f\d]{64}$/u);
  assert.deepEqual({ ...shipping.rows[0], sourceKey: "generated-source-key" }, {
    sourceKey: "generated-source-key",
    name: "Public Brand",
    pizzasPerCase: 12,
    source: {
      family: "shipping-guide",
      fileName: "public-shipping.xlsx",
      sheetName: "Shipping",
      row: 2,
      labelCell: "Shipping!A2",
      pizzasPerCaseCell: "Shipping!C2",
      displayedPizzasPerCase: "12",
    },
  });
  assert.deepEqual(parseDoughCapacityWorkbook(doughItem.bytes, "public-dough.xlsx"), dough);
  assert.deepEqual(parseShippingCapacityWorkbook(shippingItem.bytes, "public-shipping.xlsx"), shipping);
});
