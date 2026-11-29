import assert from "node:assert/strict";
import test from "node:test";
import { analyzeAuditReport, formatAuditSummary, shouldFailAudit } from "./audit-prod-ci.mjs";

function report(advisories = {}, vulnerabilities = {}) {
  return {
    advisories,
    metadata: {
      vulnerabilities: {
        info: 0,
        low: 0,
        moderate: 0,
        high: 0,
        critical: 0,
        ...vulnerabilities,
      },
      totalDependencies: 38,
    },
  };
}

test("clean production audit summarizes the explicit blocking policy", () => {
  const analysis = analyzeAuditReport(report());
  const summary = formatAuditSummary(analysis);

  assert.equal(analysis.blockingAdvisories.length, 0);
  assert.equal(analysis.blockingCount, 0);
  assert.match(summary, /critical: 0 · high: 0/);
  assert.match(summary, /fail CI on any high or critical finding/);
  assert.match(summary, /Temporary accepted-advisory exceptions: none/);
  assert.match(summary, /No known production dependency vulnerabilities/);
});

test("high and critical advisories block CI and are named in the report", () => {
  const analysis = analyzeAuditReport(report({
    "GHSA-high": {
      severity: "high",
      module_name: "high-package",
      title: "High severity issue",
      url: "https://example.test/high",
      findings: [{ version: "1.2.3" }],
    },
    "GHSA-critical": {
      severity: "critical",
      module_name: "critical-package",
      title: "Critical severity issue",
      findings: [{ version: "4.5.6" }],
    },
  }, { high: 1, critical: 1 }));
  const summary = formatAuditSummary(analysis);

  assert.deepEqual(
    analysis.blockingAdvisories.map(({ severity }) => severity).sort(),
    ["critical", "high"],
  );
  assert.match(summary, /critical-package/);
  assert.match(summary, /high-package/);
  assert.match(summary, /affected: 1\.2\.3/);
  assert.match(summary, /\*\*Result: FAIL\*\*/);
});

test("moderate findings are reported but do not block CI", () => {
  const analysis = analyzeAuditReport(report({
    "GHSA-moderate": {
      severity: "moderate",
      module_name: "moderate-package",
      title: "Moderate issue",
      findings: [{ version: "2.0.0" }],
    },
  }, { moderate: 1 }));
  const summary = formatAuditSummary(analysis);

  assert.equal(analysis.blockingAdvisories.length, 0);
  assert.match(summary, /MODERATE/);
  assert.match(summary, /\*\*Result: PASS\*\*/);
});

test("audit exits unsuccessfully for high findings or audit command errors", () => {
  const cleanAnalysis = analyzeAuditReport(report());
  const highAnalysis = analyzeAuditReport(report({
    "GHSA-high": {
      severity: "high",
      module_name: "high-package",
      title: "High severity issue",
    },
  }));

  assert.equal(shouldFailAudit(cleanAnalysis, 0), false);
  assert.equal(shouldFailAudit(highAnalysis, 0), true);
  assert.equal(shouldFailAudit(cleanAnalysis, 1), true);
  assert.match(formatAuditSummary(cleanAnalysis, 1), /pnpm audit exited with status 1/);
});

test("reported high and critical totals block even if advisory details are absent", () => {
  const analysis = analyzeAuditReport(report({}, { high: 1 }));

  assert.equal(analysis.blockingCount, 1);
  assert.equal(shouldFailAudit(analysis, 0), true);
  assert.match(formatAuditSummary(analysis), /\*\*Result: FAIL\*\*/);
});

test("malformed audit reports fail closed instead of appearing clean", () => {
  assert.throws(
    () => analyzeAuditReport({ advisories: {} }),
    /missing vulnerability totals/,
  );
});
