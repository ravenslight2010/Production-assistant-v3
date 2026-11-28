// Regenerate parser-expectations.json for the private source corpus.
//
// The expectation file is the pinned qualification artifact consumed by:
//   - core/source-workbook-corpus.test.mjs (files / relationships / combinedProjection)
//   - core/workbook-capacity-import.test.mjs (capacity: dough + shipping)
//   - core/schedule-workbook-import.test.mjs (schedules)
//
// Usage:
//   node scripts/private-corpus-expectations.mjs --out <private-expectations.json> \
//     [--base <previous-expectations.json>] [--today YYYY-MM-DD] [--corpus <dir>]
//
// --base carries the hand-curated `relationships` pins forward and re-validates
// them against the current corpus; a broken pin fails the regen loudly instead
// of dropping it. Parse results themselves are never carried over: they are
// always regenerated from the current corpus bytes.
//
// The output must be outside both the corpus and the repository. It contains
// derived parse output from private workbooks; keep it private (mode 0600).

import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  assertPrivateManifestOutput,
  buildPrivateSourceCorpusManifest,
  listPrivateSourceCorpusFiles,
  PRIVATE_SOURCE_CORPUS_ENV,
  privateSourceCorpusRoot,
} from "../core/private-source-corpus.mjs";
import { projectCombinedSetupReview } from "../core/combined-setup-review.mjs";
import { parseScheduleWorkbook } from "../core/schedule-workbook-import.mjs";
import { parseSourceWorkbook } from "../core/source-workbook-import.mjs";
import {
  parseDoughCapacityWorkbook,
  parseShippingCapacityWorkbook,
} from "../core/workbook-capacity-import.mjs";

const EXPECTATIONS_VERSION = "v3-source-parser-expectations/2";
const SOURCE_FAMILIES = Object.freeze({
  specs: "spec-sheets",
  sauce: "sauce-guides",
  cheese: "cheese-mix-specs",
  mix: "premix-sheets",
});

function parseArguments(argv) {
  const args = { base: null, corpus: null, out: null, today: null };
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    const value = argv[index + 1];
    if (argument === "--out") { args.out = value; index += 1; continue; }
    if (argument === "--base") { args.base = value; index += 1; continue; }
    if (argument === "--today") { args.today = value; index += 1; continue; }
    if (argument === "--corpus") { args.corpus = value; index += 1; continue; }
    throw new Error(`Unknown argument: ${argument}`);
  }
  if (!args.out) {
    throw new Error("Usage: node scripts/private-corpus-expectations.mjs --out <private-expectations.json> [--base <previous>] [--today YYYY-MM-DD] [--corpus <dir>]");
  }
  if (args.today && !/^\d{4}-\d{2}-\d{2}$/u.test(args.today)) {
    throw new Error(`--today must be YYYY-MM-DD, received ${args.today}`);
  }
  return args;
}

// Keep byte-identical with recordExpectation() in core/source-workbook-corpus.test.mjs;
// the test deep-compares against this exact mapped shape.
function recordExpectation(entry) {
  return {
    source: entry.source,
    brand: entry.record.data.brand ?? "",
    flavor: entry.record.data.flavor ?? "",
    values: entry.record.data.values ?? entry.record.data,
  };
}

function sourceRecord(parsed, source, context) {
  const matches = parsed.records.filter((entry) => entry.source === source);
  if (matches.length !== 1) {
    throw new Error(`${context}: expected exactly one parsed record at ${source}, found ${matches.length}`);
  }
  return matches[0];
}

function retainedValue(record, field) {
  const value = record.record.data.values?.[field];
  if (value === undefined || value === null || value === "") {
    throw new Error(`relationship pin ${field} is no longer retained by the current parser`);
  }
  return value;
}

function validateRelationship(relationship, parsedByPath, corpusFiles, parseFile) {
  const parsed = parsedByPath.get(relationship.sourcePath);
  if (!parsed) throw new Error(`relationship source ${relationship.sourcePath} is not a current source workbook`);
  retainedValue(sourceRecord(parsed, relationship.sourceRecord, relationship.sourcePath), relationship.sourceField);

  if (relationship.targetFamily === "dough-capacity") {
    const target = corpusFiles.find((file) => file.relativePath === relationship.targetPath);
    if (!target) throw new Error(`relationship target ${relationship.targetPath} is not in the corpus`);
    const parsedTarget = parseFile(target);
    if (!parsedTarget.rows.some((row) => row.name === relationship.targetName)) {
      throw new Error(`relationship target row ${relationship.targetName} is gone from ${relationship.targetPath}`);
    }
    return;
  }
  const targetParsed = parsedByPath.get(relationship.targetPath);
  if (!targetParsed) throw new Error(`relationship target ${relationship.targetPath} is not a current source workbook`);
  retainedValue(sourceRecord(targetParsed, relationship.targetRecord, relationship.targetPath), relationship.targetField);
}

async function main() {
  const args = parseArguments(process.argv.slice(2));
  const env = args.corpus ? { ...process.env, [PRIVATE_SOURCE_CORPUS_ENV]: args.corpus } : process.env;
  const root = privateSourceCorpusRoot(env);
  const repositoryRoot = fileURLToPath(new URL("../", import.meta.url));
  const output = assertPrivateManifestOutput(root, args.out, repositoryRoot);

  const corpusFiles = listPrivateSourceCorpusFiles(root);
  const manifest = buildPrivateSourceCorpusManifest(root);
  const base = args.base
    ? JSON.parse(readFileSync(path.resolve(args.base), "utf8"))
    : null;
  if (base && base.schemaVersion !== EXPECTATIONS_VERSION) {
    throw new Error(`--base schemaVersion is ${base.schemaVersion}; expected ${EXPECTATIONS_VERSION}. ` +
      "If the schema changed, review the delta before regenerating from it.");
  }

  const readBytes = (file) => readFileSync(file.absolutePath);
  const sha256Of = (bytes) => createHash("sha256").update(bytes).digest("hex");

  // Section: files (spec / sauce / cheese / premix source workbooks).
  const files = {};
  const parsedByPath = new Map();
  const sourceFiles = corpusFiles
    .filter((file) => SOURCE_FAMILIES[file.family])
    .sort((left, right) => left.relativePath.localeCompare(right.relativePath));
  for (const file of sourceFiles) {
    const parsed = parseSourceWorkbook(SOURCE_FAMILIES[file.family], readBytes(file), path.basename(file.relativePath));
    parsedByPath.set(file.relativePath, parsed);
    files[file.relativePath] = {
      sha256: sha256Of(readBytes(file)),
      sourceRows: parsed.sourceRows,
      proposedRows: parsed.proposedRows,
      skippedRows: parsed.skippedRows,
      unresolvedRows: parsed.unresolvedRows.length,
      records: parsed.records.map(recordExpectation),
    };
  }

  // Section: capacity (dough procedures + shipping guides).
  const capacity = {};
  const parseCapacityFile = (file) => (file.family === "dough"
    ? parseDoughCapacityWorkbook(readBytes(file), path.basename(file.relativePath))
    : parseShippingCapacityWorkbook(readBytes(file), path.basename(file.relativePath)));
  for (const file of corpusFiles.filter((entry) => entry.family === "dough" || entry.family === "shipping")) {
    const parsed = parseCapacityFile(file);
    capacity[file.relativePath] = {
      parser: file.family === "dough" ? "dough-procedure" : "shipping-guide",
      sha256: parsed.fileSha256,
      result: parsed,
    };
  }

  // Section: schedules. `today` is part of the pinned qualification: each file
  // keeps its prior today under --base unless overridden, so past/future row
  // classification cannot silently drift between regenerations.
  const schedules = {};
  const scheduleFiles = corpusFiles.filter((file) => file.family === "schedule");
  for (const file of scheduleFiles) {
    const today = base?.schedules?.[file.relativePath]?.today ?? args.today;
    if (!today) {
      throw new Error(`No pinned today for ${file.relativePath}; pass --today YYYY-MM-DD ` +
        "(the fixed qualification date for past/future row classification).");
    }
    const bytes = readBytes(file);
    schedules[file.relativePath] = {
      sha256: sha256Of(bytes),
      today,
      result: parseScheduleWorkbook(bytes, { fileName: path.basename(file.relativePath), today }),
    };
  }

  // Section: combined projection golden. Replays the exact staged-import input
  // the corpus test constructs, so the golden stays comparable across regens.
  const imports = [];
  for (const [index, file] of sourceFiles.entries()) {
    const fileName = path.basename(file.relativePath);
    const parsed = parseSourceWorkbook(SOURCE_FAMILIES[file.family], readBytes(file), fileName);
    imports.push({
      importId: `00000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
      revision: 1,
      family: parsed.targetFamily,
      status: "staged",
      sourceSummary: {
        sourceFamily: SOURCE_FAMILIES[file.family],
        sourceSha256: parsed.fileSha256,
        parserVersion: parsed.parserVersion,
        sourceRows: parsed.sourceRows,
        importedRows: parsed.proposedRows,
        skippedRows: parsed.skippedRows,
        unresolvedRows: parsed.unresolvedRows.length,
      },
      records: parsed.records.map((entry) => ({
        ...entry.record,
        source: { workbook: fileName, cell: entry.source },
        sourceDetails: entry.sourceDetails ?? null,
      })),
    });
  }
  const combinedProjection = {
    sourcePaths: sourceFiles.map((file) => file.relativePath),
    currentRecords: [],
    result: projectCombinedSetupReview({
      id: "10000000-0000-4000-8000-000000000001",
      createdBy: "20000000-0000-4000-8000-000000000001",
      createdAt: "2026-11-24T00:00:00.000Z",
      imports,
      currentRecords: [],
    }),
  };

  // Section: relationships. Hand-curated pins are carried forward, never
  // silently dropped: every pin must still hold against the current corpus.
  const priorRelationships = base?.relationships ?? [];
  const broken = [];
  for (const relationship of priorRelationships) {
    try {
      validateRelationship(relationship, parsedByPath, corpusFiles, parseCapacityFile);
    } catch (error) {
      broken.push(`${relationship.sourcePath} -> ${relationship.targetPath ?? relationship.targetFamily}: ${error.message}`);
    }
  }
  if (broken.length > 0) {
    throw new Error(`Relationship pins no longer hold against the current corpus:\n  ${broken.join("\n  ")}\n` +
      "Resolve the corpus/parser change deliberately before regenerating expectations.");
  }

  const expectations = {
    schemaVersion: EXPECTATIONS_VERSION,
    corpusSha256: manifest.corpusSha256,
    files,
    relationships: priorRelationships,
    combinedProjection,
    capacity,
    schedules,
  };

  mkdirSync(path.dirname(output), { recursive: true, mode: 0o700 });
  writeFileSync(output, `${JSON.stringify(expectations, null, 2)}\n`, { mode: 0o600 });
  console.log(JSON.stringify({
    status: "PASS",
    schemaVersion: EXPECTATIONS_VERSION,
    corpusSha256: manifest.corpusSha256,
    fileCount: manifest.fileCount,
    files: Object.keys(files).length,
    capacity: Object.keys(capacity).length,
    schedules: Object.keys(schedules).length,
    relationships: priorRelationships.length,
    out: output,
  }, null, 2));
}

main().catch((error) => {
  console.error(error.stack || error.message);
  process.exit(1);
});
