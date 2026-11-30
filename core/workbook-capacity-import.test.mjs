import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import * as XLSX from "xlsx";
import {
  listPrivateSourceCorpusFiles,
  privateSourceCorpusTestOptions,
  requirePrivateSourceCorpus,
} from "./private-source-corpus.mjs";
import {
  linkWorkbookCapacityRows,
  parseDoughCapacityWorkbook,
  parseShippingCapacityWorkbook,
  readWorkbookSheets,
  WorkbookCapacityImportError,
} from "./workbook-capacity-import.mjs";

function makeWorkbook(sheets) {
  const workbook = XLSX.utils.book_new();
  for (const [name, rows] of sheets) {
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(rows), name);
  }
  return XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });
}

function makeDoughWorkbookWithYieldCell(yieldCell) {
  const workbook = XLSX.utils.book_new();
  const sheet = XLSX.utils.aoa_to_sheet([
    ["Customer", "OZ", "LBS", "YIELD", "PER TRAY"],
    ["North Shop", 7.7, 310.5, "", 84],
  ]);
  sheet.D2 = yieldCell;
  XLSX.utils.book_append_sheet(workbook, sheet, "Procedure");
  return XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });
}

test("parses literal numeric dough yields and preserves source-cell provenance", () => {
  const buffer = makeWorkbook([["Procedure", [
    ["Dough mixing procedure"],
    [],
    ["Customer", "OZ", "LBS", "YIELD", "PER TRAY"],
    ["North Shop", 7.7, 310.5, 645.19, 84],
  ]]]);
  const parsed = parseDoughCapacityWorkbook(buffer, "procedure.xlsx");
  assert.equal(parsed.rows.length, 1);
  assert.equal(parsed.rows[0].name, "North Shop");
  assert.equal(parsed.rows[0].doughballYield, 645.19);
  assert.equal(parsed.rows[0].source.yieldCell, "Procedure!D4");
  assert.equal(parsed.rows[0].source.displayedYield, "645.19");
});

test("leaves formula-backed yields unresolved when a cached display value exists", () => {
  const buffer = makeDoughWorkbookWithYieldCell({ t: "n", f: "600+45.19", v: 645.19 });
  const parsed = parseDoughCapacityWorkbook(buffer, "procedure.xlsx");

  assert.equal(parsed.rows.length, 1);
  assert.equal(parsed.rows[0].doughballYield, null);
  assert.equal(parsed.rows[0].source.yieldCell, "Procedure!D2");
  assert.equal(parsed.rows[0].source.displayedYield, null);
  assert.equal(parsed.rows[0].source.yieldIsFormula, true);
});

test("leaves formula-backed yields unresolved when no cached value exists", () => {
  const buffer = makeDoughWorkbookWithYieldCell({ t: "n", f: "600+45.19" });
  const parsed = parseDoughCapacityWorkbook(buffer, "procedure.xlsx");

  assert.equal(parsed.rows.length, 1);
  assert.equal(parsed.rows[0].doughballYield, null);
  assert.equal(parsed.rows[0].source.yieldCell, "Procedure!D2");
  assert.equal(parsed.rows[0].source.displayedYield, null);
  assert.equal(parsed.rows[0].source.yieldIsFormula, true);
});

test("keeps missing yield cells unavailable instead of deriving a replacement", () => {
  const buffer = makeWorkbook([["Procedure", [
    ["Customer", "OZ", "LBS", "YIELD", "PER TRAY"],
    ["North Shop", 7.7, 310.5, "", 84],
  ]]]);
  const parsed = parseDoughCapacityWorkbook(buffer, "procedure.xlsx");
  assert.equal(parsed.rows[0].doughballYield, null);
  assert.equal(parsed.rows[0].source.displayedYield, null);
});

test("parses numeric and explicit multipack case sizes from shipping guides", () => {
  const buffer = makeWorkbook([["Shipping", [
    ["Pizza", "Notes", "Pizzas/CS"],
    ["North Shop", "", 12],
    ["South Shop", "", "4 - 3PACK"],
    ["Unknown Shop", "", "varies"],
  ]]]);
  const parsed = parseShippingCapacityWorkbook(buffer, "shipping.xlsx");
  assert.deepEqual(parsed.rows.map((row) => row.pizzasPerCase), [12, 12, null]);
  assert.equal(parsed.rows[1].source.pizzasPerCaseCell, "Shipping!C3");
});

test("links only unique exact normalized product names and remembers confirmed product codes", () => {
  const row = {
    sourceKey: "a".repeat(64),
    name: "Café’s   Dough",
  };
  assert.equal(linkWorkbookCapacityRows(
    [row],
    [{ code: "DOUGH-A", name: "CAFÉ'S Dough" }],
  )[0].linkType, "exact");

  assert.equal(linkWorkbookCapacityRows(
    [row],
    [{ code: "DOUGH-A", name: "Café’s Dough" }, { code: "DOUGH-B", name: "CAFÉ'S DOUGH" }],
  )[0].linkType, "ambiguous");

  const remembered = linkWorkbookCapacityRows(
    [row],
    [{ code: "DOUGH-A", name: "Renamed Product" }],
    [{ sourceKey: row.sourceKey, productCode: "DOUGH-A" }],
  )[0];
  assert.deepEqual([remembered.productCode, remembered.linkType], ["DOUGH-A", "remembered"]);

  const changedCode = linkWorkbookCapacityRows(
    [row],
    [{ code: "DOUGH-MERGED", name: "Renamed Product" }],
    [{ sourceKey: row.sourceKey, productCode: "DOUGH-A" }],
  )[0];
  assert.deepEqual([changedCode.productCode, changedCode.linkType], [null, "unmatched"]);
});

test("manager links resolve only unmatched rows and retain the active product's stable code", () => {
  const rows = [
    { sourceKey: "a".repeat(64), name: "Misspelled Product" },
    { sourceKey: "b".repeat(64), name: "Exact Product" },
    { sourceKey: "c".repeat(64), name: "Duplicate Product" },
  ];
  const products = [
    { code: "PRODUCT-A", name: "Correct Product" },
    { code: "EXACT", name: "Exact Product" },
    { code: "DUP-A", name: "Duplicate Product" },
    { code: "DUP-B", name: " duplicate product " },
  ];
  const managerLinks = [
    { sourceKey: rows[0].sourceKey, productCode: "product-a" },
    { sourceKey: rows[1].sourceKey, productCode: "PRODUCT-A" },
    { sourceKey: rows[2].sourceKey, productCode: "DUP-A" },
  ];

  const linked = linkWorkbookCapacityRows(rows, products, [], managerLinks);
  assert.deepEqual(linked.map(({ productCode, linkType }) => [productCode, linkType]), [
    ["PRODUCT-A", "manager"],
    ["EXACT", "exact"],
    ["DUP-A", "manager"],
  ]);
  assert.equal(linkWorkbookCapacityRows(
    [rows[2]],
    products,
    [],
  )[0].productCode, null);
});

test("uses real cell bounds instead of empty formatted XFD ranges", () => {
  const workbook = XLSX.utils.book_new();
  const sheet = XLSX.utils.aoa_to_sheet([["Acme", 20], [], ["Total", 20]]);
  sheet["!ref"] = "A1:XFD44";
  XLSX.utils.book_append_sheet(workbook, sheet, "Sparse");
  const parsed = readWorkbookSheets(
    XLSX.write(workbook, { type: "buffer", bookType: "xlsx" }),
    "sparse.xlsx",
  );
  assert.equal(parsed.sheets.length, 1);
  assert.equal(parsed.sheets[0].rows.length, 3);
  assert.deepEqual(parsed.sheets[0].rows[0].slice(0, 2), ["Acme", "20"]);
});

test("accepts the bounded 54-sheet premix shape and rejects sheets beyond the new cap", () => {
  const sheets = Array.from({ length: 54 }, (_, index) => [`Mix ${index + 1}`, [["Per Pizza", "Per Batch"], [1, 2]]]);
  const parsed = readWorkbookSheets(makeWorkbook(sheets), "54-sheets.xlsx");
  assert.equal(parsed.sheets.length, 54);
  sheets.push(["Mix 55", [[1]]]);
  assert.doesNotThrow(() => readWorkbookSheets(makeWorkbook(sheets), "55-sheets.xlsx"));
  while (sheets.length < 65) sheets.push([`Mix ${sheets.length + 1}`, [[1]]]);
  assert.throws(
    () => readWorkbookSheets(makeWorkbook(sheets), "65-sheets.xlsx"),
    /between one and 64 sheets/u,
  );
});

test("matches exact private expectations for every dough procedure and shipping guide", privateSourceCorpusTestOptions(), async () => {
  const corpusRoot = requirePrivateSourceCorpus();
  const expectationsPath = path.resolve(process.env.V3_PRIVATE_SOURCE_EXPECTATIONS
    || path.join(path.dirname(path.dirname(corpusRoot)), "parser-expectations.json"));
  const expectations = JSON.parse(await readFile(expectationsPath, "utf8"));
  const diagnostics = new Set();
  if (expectations.schemaVersion !== "v3-source-parser-expectations/2") diagnostics.add("schema");
  const files = listPrivateSourceCorpusFiles(corpusRoot)
    .filter((file) => file.family === "dough" || file.family === "shipping");
  const expectedPaths = Object.keys(expectations.capacity ?? {}).sort();
  const actualPaths = files.map((file) => file.relativePath).sort();
  if (!isDeepStrictEqual(expectedPaths, actualPaths)) diagnostics.add("inventory");

  const doughResults = [];
  const shippingResults = [];
  for (const file of files) {
    const familyCode = file.family === "dough" ? "dough" : "shipping";
    if (file.format !== ".xlsx") diagnostics.add(`${familyCode}-format`);
    const expected = expectations.capacity?.[file.relativePath];
    if (!expected) diagnostics.add(`${familyCode}-expectation`);
    try {
      const parsed = file.family === "dough"
        ? parseDoughCapacityWorkbook(await readFile(file.absolutePath), path.basename(file.relativePath))
        : parseShippingCapacityWorkbook(await readFile(file.absolutePath), path.basename(file.relativePath));
      if (expected) {
        const parser = file.family === "dough" ? "dough-procedure" : "shipping-guide";
        if (expected.parser !== parser) diagnostics.add(`${familyCode}-parser`);
        if (parsed.fileSha256 !== expected.sha256) diagnostics.add(`${familyCode}-hash`);
        if (!isDeepStrictEqual(parsed, expected.result)) diagnostics.add(`${familyCode}-output`);
      }
      (file.family === "dough" ? doughResults : shippingResults).push(...parsed.rows);
    } catch {
      diagnostics.add(`${familyCode}-execution`);
    }
  }
  const approvedRow = doughResults.find((row) => row.name === "12'' Aldo");
  if (!approvedRow) diagnostics.add("dough-anchor");
  else {
    const formulaBacked = approvedRow.source.yieldIsFormula === true;
    const hasPositiveLiteralYield = Number.isFinite(approvedRow.doughballYield)
      && approvedRow.doughballYield > 0;
    if ((formulaBacked && approvedRow.doughballYield !== null)
      || (!formulaBacked && !hasPositiveLiteralYield)) {
      diagnostics.add("dough-yield");
    }
    if (approvedRow.source.yieldCell !== "Sheet1!E32") diagnostics.add("dough-citation");
  }
  if (!shippingResults.some((row) => row.name === "Aldo's" && row.pizzasPerCase === 12)) {
    diagnostics.add("shipping-anchor");
  }
  if (diagnostics.size) {
    console.log(`READINESS_PRIVATE_DIAG:capacity:${[...diagnostics].sort().join(",")}`);
    assert.fail("Private capacity expectations require review; see bounded category identifiers");
  }
});

test("rejects invalid workbooks and unsupported file families explicitly", () => {
  assert.throws(
    () => parseDoughCapacityWorkbook(Buffer.from("not an xlsx"), "procedure.xlsx"),
    WorkbookCapacityImportError,
  );
  assert.throws(
    () => parseDoughCapacityWorkbook(makeWorkbook([["Sheet1", [["not a dough table"]]]]), "procedure.xlsx"),
    /No doughball yield table was found/u,
  );
});
