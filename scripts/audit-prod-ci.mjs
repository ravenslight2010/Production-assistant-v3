import { appendFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const blockingSeverities = new Set(["high", "critical"]);
const severityOrder = ["critical", "high", "moderate", "low", "info"];

function advisoryEntries(report) {
  if (!report || typeof report !== "object" || Array.isArray(report)) {
    throw new TypeError("The production dependency audit did not return a JSON object.");
  }
  if (!report.advisories || typeof report.advisories !== "object" || Array.isArray(report.advisories)) {
    throw new TypeError("The production dependency audit report is missing its advisories object.");
  }
  if (!report.metadata?.vulnerabilities || typeof report.metadata.vulnerabilities !== "object") {
    throw new TypeError("The production dependency audit report is missing vulnerability totals.");
  }

  return Object.entries(report.advisories).map(([id, advisory]) => {
    if (!advisory || typeof advisory !== "object" || typeof advisory.severity !== "string") {
      throw new TypeError(`Advisory ${id} is missing its severity.`);
    }
    return { id, ...advisory, severity: advisory.severity.toLowerCase() };
  });
}

export function analyzeAuditReport(report) {
  const advisories = advisoryEntries(report);
  const counts = report.metadata.vulnerabilities;
  const blockingAdvisories = advisories.filter((item) => blockingSeverities.has(item.severity));
  const blockingCount = Math.max(
    blockingAdvisories.length,
    (Number.isInteger(counts.high) ? counts.high : 0) + (Number.isInteger(counts.critical) ? counts.critical : 0),
  );

  return {
    advisories: advisories.sort((a, b) => {
      const severityDifference = severityOrder.indexOf(a.severity) - severityOrder.indexOf(b.severity);
      return severityDifference || a.module_name.localeCompare(b.module_name) || a.id.localeCompare(b.id);
    }),
    blockingAdvisories,
    blockingCount,
    counts: Object.fromEntries(
      severityOrder.map((severity) => [severity, Number.isInteger(counts[severity]) ? counts[severity] : 0]),
    ),
    dependencyCount: Number.isInteger(report.metadata.totalDependencies)
      ? report.metadata.totalDependencies
      : null,
  };
}

export function shouldFailAudit(analysis, commandStatus) {
  return analysis.blockingCount > 0 || commandStatus !== 0;
}

export function formatAuditSummary(analysis, commandStatus = 0) {
  const { advisories, blockingCount, counts, dependencyCount } = analysis;
  const countSummary = severityOrder
    .map((severity) => `${severity}: ${counts[severity]}`)
    .join(" · ");
  const dependencySummary = dependencyCount === null ? "" : ` across ${dependencyCount} production dependencies`;
  const lines = [
    "## Production dependency audit",
    "",
    `Findings${dependencySummary}: ${countSummary}.`,
    "Policy: fail CI on any high or critical finding. Moderate, low, and informational findings are reported without failing. Temporary accepted-advisory exceptions: none.",
    "",
  ];

  if (advisories.length === 0) {
    lines.push("No known production dependency vulnerabilities were found.");
  } else {
    lines.push("### Findings");
    for (const advisory of advisories) {
      const packageName = advisory.module_name ?? "unknown package";
      const title = advisory.title ?? `Advisory ${advisory.id}`;
      const affectedVersions = [...new Set(
        (advisory.findings ?? []).map((finding) => finding.version).filter(Boolean),
      )];
      const affectedSummary = affectedVersions.length ? `; affected: ${affectedVersions.join(", ")}` : "";
      const link = advisory.url ? ` ([advisory](${advisory.url}))` : "";
      lines.push(`- **${advisory.severity.toUpperCase()}** \`${packageName}\`: ${title}${affectedSummary}${link}`);
    }
  }

  if (blockingCount > 0) {
    lines.push("", `**Result: FAIL** — ${blockingCount} high or critical finding(s) require action.`);
  } else if (commandStatus !== 0) {
    lines.push("", `**Result: FAIL** — pnpm audit exited with status ${commandStatus}; CI fails closed when the audit command fails.`);
  } else {
    lines.push("", "**Result: PASS**");
  }
  return lines.join("\n");
}

function writeSummary(markdown) {
  console.log(markdown);
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${markdown}\n`);
  }
}

function runAudit() {
  const result = spawnSync("pnpm", ["audit", "--prod", "--audit-level", "high", "--json"], {
    encoding: "utf8",
    maxBuffer: 10 * 1024 * 1024,
  });

  if (result.error) {
    const message = `Production dependency audit could not run: ${result.error.message}`;
    writeSummary(`## Production dependency audit\n\n**Result: FAIL** — ${message}`);
    return 1;
  }

  let report;
  try {
    report = JSON.parse(result.stdout.trim());
  } catch {
    const detail = (result.stderr || result.stdout || "No output was returned.").trim().slice(0, 2000);
    writeSummary([
      "## Production dependency audit",
      "",
      "**Result: FAIL** — The audit did not return a readable JSON report; CI fails closed.",
      "",
      "```text",
      detail,
      "```",
    ].join("\n"));
    return 1;
  }

  try {
    const analysis = analyzeAuditReport(report);
    writeSummary(formatAuditSummary(analysis, result.status));
    return shouldFailAudit(analysis, result.status) ? 1 : 0;
  } catch (error) {
    writeSummary([
      "## Production dependency audit",
      "",
      `**Result: FAIL** — ${error.message} CI fails closed because the audit report could not be evaluated.`,
    ].join("\n"));
    return 1;
  }
}

if (process.argv[1] && new URL(import.meta.url).pathname === process.argv[1]) {
  process.exitCode = runAudit();
}
